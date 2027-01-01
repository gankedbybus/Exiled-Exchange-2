/** Works out the total DPS that a Divine Orb can give a weapon within the tiers of its modifiers. */

import type { ParsedItem } from "@/parser";
import { ModifierType, type StatRoll } from "@/parser/modifiers";
import { isLocked } from "@/parser/ParsedItem";
import { weaponDps } from "../filters/pseudo/weapon-dps";
import { roundRoll } from "../filters/util";

/** What a Divine Orb rerolls. It changes no fractured modifier, augment or enchantment. */
const REROLLED = new Set([
  ModifierType.Explicit,
  ModifierType.Implicit,
  ModifierType.Crafted,
  ModifierType.Desecrated,
]);

export interface DpsRange {
  current: number;
  min: number;
  average: number;
  max: number;
}

type Range = Pick<StatRoll, "min" | "max">;

/** Returns null for an item whose DPS a Divine Orb cannot change. */
export function dpsRange(item: ParsedItem): DpsRange | null {
  if (isLocked(item)) return null;

  const { value, min, max } = totalDps(item, (roll) => roll);
  // Each roll is a factor or a term of its own, so their middles give the average of all results
  const average = totalDps(item, (roll) => {
    const middle = (roll.min + roll.max) / 2;
    return { min: middle, max: middle };
  }).min;

  const range: DpsRange = {
    current: roundRoll(value, false),
    min: roundRoll(min, false),
    average: roundRoll(average, false),
    max: roundRoll(max, false),
  };
  return range.min === range.max ? null : range;
}

/** Returns the total DPS with the range that `rangeOf` gives each rerolled value, and every other value fixed. */
function totalDps(
  item: ParsedItem,
  rangeOf: (roll: StatRoll) => Range,
): StatRoll {
  const statsByType = item.statsByType.map((calc) => ({
    ...calc,
    sources: calc.sources.map((source) => {
      const roll = source.contributes;
      if (!roll) return source;
      const { min, max } = REROLLED.has(source.modifier.info.type)
        ? rangeOf(roll)
        : { min: roll.value, max: roll.value };
      return { ...source, contributes: { ...roll, min, max } };
    }),
  }));
  return weaponDps({ ...item, statsByType }).total.roll;
}
