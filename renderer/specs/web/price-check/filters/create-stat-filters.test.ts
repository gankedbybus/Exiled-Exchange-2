import { parseClipboard } from "@/parser";
import { ItemRarity, ParsedItem } from "@/parser/ParsedItem";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { __testExports } from "@/web/price-check/filters/create-stat-filters";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestItem } from "@specs/helper";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { StatFilterRoll } from "@/web/price-check/filters/interfaces";

describe("item mod count tests", () => {
  it.each([
    [ItemRarity.Normal, 0],
    [ItemRarity.Magic, 1],
    [ItemRarity.Rare, 3],
  ])("%#. Should return correct base for %s", (rarity, expected) => {
    const item: ParsedItem = {
      ...createTestItem(),
      rarity,
    };

    const res = __testExports.itemMaxModifiersBySlot(item, []);

    expect(res).toEqual([expected * 2, expected, expected]);
  });

  function createTestStatByRef(
    ref: string,
    roll: number,
  ): { statRef: string; roll: StatFilterRoll } {
    return {
      statRef: ref,
      roll: {
        value: roll,
      } as unknown as StatFilterRoll,
    };
  }

  it.each([
    [ItemRarity.Rare, [], 3, 3],
    [ItemRarity.Rare, [{ ref: "# to all Attributes", roll: 1 }], 3, 3],
    [ItemRarity.Magic, [{ ref: "# Suffix Modifier allowed", roll: 2 }], 1, 3],
    [ItemRarity.Magic, [{ ref: "# Prefix Modifier allowed", roll: -1 }], 0, 1],
    [ItemRarity.Rare, [{ ref: "# Suffix Modifier allowed", roll: 2 }], 3, 5],
    [ItemRarity.Rare, [{ ref: "# Suffix Modifier allowed", roll: 1 }], 3, 4],
    [ItemRarity.Rare, [{ ref: "# Suffix Modifier allowed", roll: -1 }], 3, 2],
    [ItemRarity.Rare, [{ ref: "# Suffix Modifier allowed", roll: -2 }], 3, 1],
    [ItemRarity.Rare, [{ ref: "# Suffix Modifier allowed", roll: -3 }], 3, 0],
    [ItemRarity.Rare, [{ ref: "# Prefix Modifier allowed", roll: 2 }], 5, 3],
    [ItemRarity.Rare, [{ ref: "# Prefix Modifier allowed", roll: 1 }], 4, 3],
    [ItemRarity.Rare, [{ ref: "# Prefix Modifier allowed", roll: -1 }], 2, 3],
    [ItemRarity.Rare, [{ ref: "# Prefix Modifier allowed", roll: -2 }], 1, 3],
    [ItemRarity.Rare, [{ ref: "# Prefix Modifier allowed", roll: -3 }], 0, 3],
    [
      ItemRarity.Rare,
      [
        { ref: "# Prefix Modifier allowed", roll: 1 },
        { ref: "# Suffix Modifier allowed", roll: 1 },
      ],
      4,
      4,
    ],
    [
      ItemRarity.Rare,
      [
        { ref: "# Prefix Modifier allowed", roll: 2 },
        { ref: "# Suffix Modifier allowed", roll: -1 },
      ],
      5,
      2,
    ],
    [
      ItemRarity.Rare,
      [
        { ref: "# Prefix Modifier allowed", roll: -1 },
        { ref: "# Suffix Modifier allowed", roll: 2 },
      ],
      2,
      5,
    ],
    [
      ItemRarity.Rare,
      [
        { ref: "# Prefix Modifier allowed", roll: -2 },
        { ref: "# Suffix Modifier allowed", roll: -2 },
      ],
      1,
      1,
    ],
    [
      ItemRarity.Rare,
      [
        { ref: "# Prefix Modifier allowed", roll: -3 },
        { ref: "# Suffix Modifier allowed", roll: 2 },
      ],
      0,
      5,
    ],
    [
      ItemRarity.Rare,
      [
        { ref: "# Suffix Modifier allowed", roll: 2 },
        { ref: "# Suffix Modifier allowed", roll: 2 },
      ],
      3,
      7,
    ],
  ])(
    "%#. should change amount for items with stats that modify max mods",
    (
      rarity: ItemRarity,
      stats: Array<{ ref: string; roll: number }>,
      expectedPrefix,
      expectedSuffix,
    ) => {
      const item: ParsedItem = {
        ...createTestItem(),
        rarity,
      };

      const res = __testExports.itemMaxModifiersBySlot(
        item,
        stats.map((stat) => createTestStatByRef(stat.ref, stat.roll)),
      );

      expect(res).toEqual([
        expectedPrefix + expectedSuffix,
        expectedPrefix,
        expectedSuffix,
      ]);
    },
  );
});

describe("open prefix/suffix filter", () => {
  const PREFIX = `{ Prefix Modifier "Crackling" (Tier: 7) — Damage, Elemental, Lightning, Attack }
Adds 1(1-4) to 50(46-66) Lightning Damage
`;
  const SUFFIX = `{ Suffix Modifier "of the Brute" (Tier: 8) — Attribute }
+8(5-8) to Strength
`;

  beforeEach(async () => {
    setupTests();
    await init("en");
  });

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
    const { presets, active } = createPresets(item, {
      league: "Standard",
      currency: undefined,
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      defaultAllSelected: false,
    } as unknown as Parameters<typeof createPresets>[1]);
    const preset = presets.find((p) => p.id === active)!;
    const row = preset.stats.find(
      (s) => s.tradeId[0] === "item.has_empty_modifier",
    );
    const searched = createTradeRequest(preset.filters, preset.stats, item)
      .query.stats.flatMap((group) => (group.disabled ? [] : group.filters))
      .filter((f) => !f.disabled && f.id.includes("number_of_empty"));
    return { active, row, searched };
  }

  it.each([
    ["suffix", "Crackling Temple Maul", PREFIX],
    ["prefix", "Temple Maul of the Brute", SUFFIX],
  ])("magic item with an open %s searches for it", (open, name, mods) => {
    const { active, row, searched } = defaultSearch("Magic", name, mods);
    expect(active).toBe("filters.preset_pseudo");
    expect(row).toMatchObject({ disabled: false, hidden: undefined });
    expect(searched).toEqual([
      expect.objectContaining({
        id: `pseudo.pseudo_number_of_empty_${open}_mods`,
        value: expect.objectContaining({ min: 1 }),
      }),
    ]);
  });

  it("magic item with both slots filled has no such filter", () => {
    const { row, searched } = defaultSearch(
      "Magic",
      "Crackling Temple Maul of the Brute",
      PREFIX + SUFFIX,
    );
    expect(row).toBeUndefined();
    expect(searched).toEqual([]);
  });

  it("stays off and hidden for rare items", () => {
    const { row, searched } = defaultSearch(
      "Rare",
      "Doom Bane\nTemple Maul",
      PREFIX + SUFFIX,
    );
    expect(row).toMatchObject({
      disabled: true,
      hidden: "filters.hide_empty_mod",
    });
    expect(searched).toEqual([]);
  });
});
