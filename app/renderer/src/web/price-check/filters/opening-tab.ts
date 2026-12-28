import { ItemRarity, type ParsedItem } from "@/parser";
import type { createPresets } from "./create-presets";

type Presets = ReturnType<typeof createPresets>;

const BASE_ITEM = "filters.preset_base_item";

/** Returns the presets with the Base item tab open for a magic item that has one: such an item sells as a base to craft on. */
export function openBaseItemTab(item: ParsedItem, created: Presets): Presets {
  const opens =
    item.rarity === ItemRarity.Magic &&
    created.presets.some(({ id }) => id === BASE_ITEM);
  return opens ? { ...created, active: BASE_ITEM } : created;
}
