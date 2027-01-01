import { beforeAll, describe, expect, it } from "vitest";
import {
  BowThreeAugments,
  FracturedItem,
  Greentusk,
  HighCritWeapon,
  HighDamageRareItem,
  HighRollUnique,
  ItemAllTheModifierTypes,
  MagicItem,
  NormalItem,
  RareDagger,
  RareItem,
  RareWand,
} from "@specs/Parser/items";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { dpsRange } from "@/web/price-check/dps-range/dps-range";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createTestCreateOptions } from "@specs/helper";

beforeAll(async () => {
  setupTests();
  await init("en");
});

const parse = (rawText: string) => parseClipboard(rawText)._unsafeUnwrap();
const rangeOf = (rawText: string) => dpsRange(parse(rawText));

const withQuality = (rawText: string, quality: number, damage: string) =>
  rawText.replace(
    /Physical Damage: \S+/,
    `Quality: +${quality}% (augmented)\nPhysical Damage: ${damage}`,
  );
const withLastLine = (rawText: string, line: string) =>
  `${rawText.trimEnd()}\n--------\n${line}\n`;
const withoutRanges = (rawText: string) =>
  rawText.replace(/^\{.*\}\n/gm, "").replace(/\([\d.]+-[\d.]+\)/g, "");

const notCorrupted = (rawText: string) =>
  rawText.replace("--------\nCorrupted\n", "");

const UnidentifiedDagger = `Item Class: Daggers
Rarity: Rare
Plate Piercer
--------
Physical Damage: 26-48
Critical Hit Chance: 15.00%
Attacks per Second: 1.80
--------
Requires: Level 75, 90 (augmented) Dex, 71 (augmented) Int
--------
Item Level: 82
--------
{ Implicit Modifier }
Ambushing Hits with this weapon Break 1595(1500-2000) Armour
--------
Unidentified
`;

// The numbers come from the item texts: base damage, added damage, increased damage and attack speed at each end
describe("the range of a weapon", () => {
  it.each([
    [
      "with physical damage and no quality",
      RareDagger.rawText,
      { current: 427, min: 360, average: 408, max: 458 },
    ],
    [
      "with elemental modifiers only",
      RareItem.rawText,
      { current: 173, min: 147, average: 167, max: 186 },
    ],
    [
      "with physical and elemental damage, an augment and a crafted modifier",
      notCorrupted(BowThreeAugments.rawText),
      { current: 610, min: 531, average: 587, max: 645 },
    ],
    [
      "of a magic weapon",
      MagicItem.rawText,
      { current: 107, min: 105, average: 112, max: 119 },
    ],
    [
      "of a unique",
      HighRollUnique.rawText,
      { current: 503, min: 351, average: 428, max: 510 },
    ],
    [
      "of a unique with added damage",
      Greentusk.rawText,
      { current: 50, min: 46, average: 52, max: 58 },
    ],
    [
      "with 29% quality, an augment, a desecrated modifier and a fractured attack speed",
      HighDamageRareItem.rawText,
      { current: 1507, min: 1240, average: 1388, max: 1540 },
    ],
    [
      "with 25% quality, an augment and fractured added damage",
      FracturedItem.rawText,
      { current: 624, min: 560, average: 592, max: 624 },
    ],
  ])("%s", (_, rawText, expected) => {
    expect(rangeOf(rawText)).toEqual(expected);
  });

  it("counts 10% quality as 20%", () => {
    const dagger = withQuality(RareDagger.rawText, 10, "146-289");
    expect(parse(dagger).quality).toBe(10);
    expect(rangeOf(dagger)).toEqual({
      current: 427,
      min: 359,
      average: 407,
      max: 458,
    });
  });

  it("keeps a fractured modifier at its value", () => {
    const line = '{ Prefix Modifier "Tyrannical"';
    const fractured = RareDagger.rawText.replace(
      line,
      '{ Fractured Prefix Modifier "Tyrannical"',
    );
    expect(fractured).not.toBe(RareDagger.rawText);
    expect(rangeOf(fractured)).toEqual({
      current: 427,
      min: 375,
      average: 414,
      max: 453,
    });
  });

  it.each(["Crafted", "Desecrated"])("rerolls a %s modifier", (kind) => {
    const changed = RareDagger.rawText.replace(
      '{ Prefix Modifier "Tyrannical"',
      `{ ${kind} Prefix Modifier "Tyrannical"`,
    );
    expect(parse(changed).newMods.map(({ info }) => info.type)).toContain(
      kind.toLowerCase(),
    );
    expect(rangeOf(changed)).toEqual(rangeOf(RareDagger.rawText));
  });

  it.each([
    ["rerolls an implicit", "", { min: 344, average: 408, max: 479 }],
    [
      "keeps an enchantment",
      " (enchant)",
      { min: 360, average: 408, max: 458 },
    ],
  ])("%s attack speed", (_, ending, expected) => {
    const changed = RareDagger.rawText.replace(
      /\{ Implicit Modifier \}\n.*\n/,
      `${ending ? "" : "{ Implicit Modifier }\n"}10(5-15)% increased Attack Speed${ending}\n`,
    );
    expect(rangeOf(changed)).toEqual({ current: 427, ...expected });
  });

  it("starts from the DPS that the filter shows", () => {
    for (const { rawText } of [RareItem, HighDamageRareItem, HighRollUnique]) {
      const { stats } = createPresets(parse(rawText), createTestCreateOptions())
        .presets[0];
      const dps =
        stats.find(({ tradeId }) => tradeId[0] === "item.total_dps") ??
        stats.find(({ tradeId }) => tradeId[0] === "item.physical_dps");
      expect(present(rangeOf(rawText)).current).toBe(present(dps?.roll).value);
    }
  });
});

describe("no range", () => {
  it.each([
    ["a corrupted weapon", BowThreeAugments.rawText],
    [
      "a corrupted weapon with every kind of modifier",
      ItemAllTheModifierTypes.rawText,
    ],
    ["a mirrored weapon", withLastLine(RareDagger.rawText, "Mirrored")],
    ["a sanctified weapon", withLastLine(RareDagger.rawText, "Sanctified")],
    ["a text without ranges", withoutRanges(RareDagger.rawText)],
    ["an unidentified weapon", UnidentifiedDagger],
    ["a weapon whose modifiers do not change its DPS", HighCritWeapon.rawText],
    ["a wand, which has no attacks", RareWand.rawText],
    ["a helmet", NormalItem.rawText],
  ])("for %s", (_, rawText) => {
    expect(rangeOf(rawText)).toBeNull();
  });

  it("for a weapon whose rolled damage is all fractured", () => {
    const fractured = MagicItem.rawText.replace(
      '{ Prefix Modifier "Crackling"',
      '{ Fractured Prefix Modifier "Crackling"',
    );
    expect(parse(fractured).isFractured).toBe(true);
    expect(rangeOf(fractured)).toBeNull();
  });
});
