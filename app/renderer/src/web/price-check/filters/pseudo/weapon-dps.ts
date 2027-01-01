import type { ParsedItem } from "@/parser";
import {
  calcPropBounds,
  OTHER_PSEUDO_STATS,
  propAt20Quality,
  QUALITY_STATS,
} from "@/parser/calc-q20";
import type { StatRoll } from "@/parser/modifiers";

/** Returns a weapon's attack speed and its DPS of each kind, with physical damage at 20% quality or its own above that. */
export function weaponDps(item: ParsedItem) {
  const attackSpeed = calcPropBounds(
    item.weaponAS ?? 0,
    OTHER_PSEUDO_STATS.ATTACK_SPEED,
    item,
  );
  const perSecond = (roll: StatRoll): StatRoll => ({
    value: roll.value * attackSpeed.roll.value,
    min: roll.min * attackSpeed.roll.min,
    max: roll.max * attackSpeed.roll.max,
  });
  const dpsOf = (damage: ReturnType<typeof calcPropBounds>) => ({
    roll: perSecond(damage.roll),
    sources: damage.sources,
  });
  const elementalDps = (
    damage: number | undefined,
    type: "ELEMENTAL" | "FIRE" | "COLD" | "LIGHTNING",
  ) =>
    dpsOf(
      calcPropBounds(damage ?? 0, OTHER_PSEUDO_STATS[`${type}_DAMAGE`], item),
    );

  const physical = dpsOf(
    propAt20Quality(
      item.weaponPHYSICAL ?? 0,
      QUALITY_STATS.PHYSICAL_DAMAGE,
      item,
    ),
  );
  const elemental = elementalDps(item.weaponELEMENTAL, "ELEMENTAL");

  return {
    attackSpeed,
    physical,
    elemental,
    fire: elementalDps(item.weaponFIRE, "FIRE"),
    cold: elementalDps(item.weaponCOLD, "COLD"),
    lightning: elementalDps(item.weaponLIGHTNING, "LIGHTNING"),
    total: {
      roll: {
        value: physical.roll.value + elemental.roll.value,
        min: physical.roll.min + elemental.roll.min,
        max: physical.roll.max + elemental.roll.max,
      },
      sources: [...elemental.sources, ...physical.sources],
    },
  };
}
