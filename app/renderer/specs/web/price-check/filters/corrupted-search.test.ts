import { beforeEach, describe, expect, it } from "vitest";
import { createTestCreateOptions } from "@specs/helper";
import {
  MagicGoldRing,
  MagicJewel,
  MetaSkillGem,
  RareItem,
  RareJewel,
  RareMap,
  RuIrradiatedTablet,
  TwoLineOneImplicitItem,
  UniqueItem,
} from "@specs/Parser/items";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { parseClipboard, type ParsedItem } from "@/parser";
import { createPresets } from "@/web/price-check/filters/create-presets";
import type { ItemFilters } from "@/web/price-check/filters/interfaces";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { searchPage } from "@/web/price-check/trade/trade-page";

const corrupted = (text: string) => `${text}--------\nCorrupted\n`;
const parsed = (text: string) => parseClipboard(text)._unsafeUnwrap();

/** Returns the corrupted and sanctified filters that the search of each tab sends, after `change` edits the filters. */
function sent(item: ParsedItem, change: (filters: ItemFilters) => void) {
  const { presets } = createPresets(item, createTestCreateOptions());
  return presets.map(({ filters, stats }) => {
    change(filters);
    const { query } = createTradeRequest(filters, stats, item);
    const { corrupted, sanctified } = query.filters.misc_filters?.filters ?? {};
    return { corrupted: corrupted?.option, sanctified: sanctified?.option };
  });
}

const unchanged = () => {};
const setCorrupted = (value: boolean | "any") => (filters: ItemFilters) => {
  present(filters.corrupted).value = value;
};

beforeEach(async () => {
  setupTests();
  await init("en");
});

describe("the search of a corrupted item", () => {
  it.each([
    ["a rare bow", corrupted(RareItem.rawText)],
    ["a magic ring", corrupted(MagicGoldRing.rawText)],
    ["a unique", corrupted(UniqueItem.rawText)],
    ["a rare jewel", corrupted(RareJewel.rawText)],
    ["a magic jewel", corrupted(MagicJewel.rawText)],
    ["a skill gem", corrupted(MetaSkillGem.rawText)],
    ["an item with an implicit modifier", TwoLineOneImplicitItem.rawText],
  ])("finds only corrupted ones, for %s in every tab", (_name, text) => {
    const item = parsed(text);
    expect(item.isCorrupted).toBe(true);

    for (const { corrupted } of sent(item, unchanged)) {
      expect(corrupted).toBe("true");
    }
  });

  it.each(["Осквернено ", "Дважды осквернено"])(
    "finds only corrupted ones in Russian: '%s'",
    async (line) => {
      setupTests({ language: "ru" });
      await init("ru");
      const text = `${RuIrradiatedTablet.rawText}--------\n${line}\n`;

      expect(sent(parsed(text), unchanged)).toEqual([
        { corrupted: "true", sanctified: "false" },
      ]);
    },
  );

  it("is the one that the Trade button opens", () => {
    const item = parsed(corrupted(UniqueItem.rawText));
    const [{ filters, stats }] = createPresets(
      item,
      createTestCreateOptions(),
    ).presets;

    const page = searchPage(filters, stats, item);

    const path = "filters.misc_filters.filters.corrupted.option";
    expect(page.query).toHaveProperty(path, "true");
    expect(page.oldQuery).toHaveProperty(`query.${path}`, "true");
  });

  it("finds waystones that are not corrupted too, since their modifiers set the price", () => {
    const item = parsed(corrupted(RareMap.rawText));
    expect(item.isCorrupted).toBe(true);

    for (const { corrupted } of sent(item, unchanged)) {
      expect(corrupted).toBeUndefined();
    }
  });
});

describe("the corrupted filter of the price check", () => {
  it.each([
    ["corrupted", corrupted(RareItem.rawText)],
    ["not corrupted", RareItem.rawText],
  ])("can be changed for an item that is %s", (_name, text) => {
    const item = parsed(text);

    expect(sent(item, setCorrupted(true))[0].corrupted).toBe("true");
    expect(sent(item, setCorrupted(false))[0].corrupted).toBe("false");
    expect(sent(item, setCorrupted("any"))[0]).toEqual({
      corrupted: undefined,
      sanctified: undefined,
    });
  });

  it("leaves out corrupted items for one that is not corrupted", () => {
    const item = parsed(RareItem.rawText);

    expect(sent(item, unchanged)[0]).toEqual({
      corrupted: "false",
      sanctified: "false",
    });
  });

  it("is sent for a sanctified item only when it asks for corrupted ones", () => {
    const item = parsed(`${RareItem.rawText}--------\nSanctified\n`);
    expect(item.isSanctified).toBe(true);

    expect(sent(item, unchanged)[0].corrupted).toBeUndefined();
    expect(sent(item, setCorrupted(true))[0].corrupted).toBe("true");
  });
});
