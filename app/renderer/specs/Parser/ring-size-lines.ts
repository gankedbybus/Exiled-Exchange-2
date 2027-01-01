/** Copies of a Controlled Metamorphosis, whose ring size the game writes with a range in an advanced copy. */

import { present } from "@specs/present";
import { CLIENT_STRINGS, ITEM_BY_REF } from "@/assets/data";
import type { Config } from "@/web/Config";

/**
 * The line of each size from Very Small to Massive and the header above it, from `advanced_mod_stat_descriptions.csd` and
 * `ClientStrings` of game version 1.0.1.
 */
export const RING_SIZE_LINES: Array<{
  language: Config["language"];
  header: string;
  lines: string[];
}> = [
  {
    language: "en",
    header: "Unique Modifier",
    lines: [
      "Only affects Passives in Very Small Ring(Very Small-Massive Ring)",
      "Only affects Passives in Small Ring(Very Small-Massive Ring)",
      "Only affects Passives in Medium-Small Ring(Very Small-Massive Ring)",
      "Only affects Passives in Medium Ring(Very Small-Massive Ring)",
      "Only affects Passives in Medium-Large Ring(Very Small-Massive Ring)",
      "Only affects Passives in Large Ring(Very Small-Massive Ring)",
      "Only affects Passives in Very Large Ring(Very Small-Massive Ring)",
      "Only affects Passives in Massive Ring(Very Small-Massive Ring)",
    ],
  },
  {
    language: "ru",
    header: "Уникальное свойство",
    lines: [
      "Влияет только на пассивные умения внутри очень малого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри малого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри средне-малого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри среднего кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри средне-большого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри большого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри очень большого кольца (очень малого-огромного кольца)",
      "Влияет только на пассивные умения внутри огромного кольца (очень малого-огромного кольца)",
    ],
  },
  {
    language: "de",
    header: "Einzigartiger Modifikator",
    lines: [
      "Beeinflusst nur Passive in sehr kleinem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in kleinem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in mittlerem-kleinem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in mittlerem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in mittlerem-großem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in großem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in sehr großem Ring(sehr kleiner-massiver Ring)",
      "Beeinflusst nur Passive in massivem Ring(sehr kleiner-massiver Ring)",
    ],
  },
  {
    language: "fr",
    header: "Modificateur d'Objet unique",
    lines: [
      "Affecte uniquement les Talents situés dans un très petit anneau (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un petit anneau (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un anneau légèrement moyen (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un anneau moyen (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un anneau grandement moyen (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un grand anneau (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un très grand anneau (anneau très petit-gigantesque)",
      "Affecte uniquement les Talents situés dans un anneau gigantesque (anneau très petit-gigantesque)",
    ],
  },
  {
    language: "es",
    header: "Mod. único",
    lines: [
      "Solo afecta a las pasivas en un anillo muy pequeño (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo pequeño (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo mediano-pequeño (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo mediano (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo mediano-grande (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo grande (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo muy grande (anillo muy pequeño-enorme)",
      "Solo afecta a las pasivas en un anillo enorme (anillo muy pequeño-enorme)",
    ],
  },
  {
    language: "pt",
    header: "Modificador Único",
    lines: [
      "Afeta apenas as passivas no círculo muito pequeno (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo pequeno (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo pequeno a mediano (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo mediano (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo mediano a grande (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo grande (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo muito grande (de muito pequeno a gigante)",
      "Afeta apenas as passivas no círculo gigante (de muito pequeno a gigante)",
    ],
  },
  {
    language: "ja",
    header: "ユニークモッド",
    lines: [
      "極小リング内のパッシブにだけ影響する (極小-巨大リング)",
      "小型リング内のパッシブにだけ影響する (極小-巨大リング)",
      "中小型リング内のパッシブにだけ影響する (極小-巨大リング)",
      "中型リング内のパッシブにだけ影響する (極小-巨大リング)",
      "中大型リング内のパッシブにだけ影響する (極小-巨大リング)",
      "大型リング内のパッシブにだけ影響する (極小-巨大リング)",
      "特大リング内のパッシブにだけ影響する (極小-巨大リング)",
      "巨大リング内のパッシブにだけ影響する (極小-巨大リング)",
    ],
  },
  {
    language: "ko",
    header: "고유 속성 부여",
    lines: [
      "매우 좁은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "좁은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "중간 반경-좁은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "중간 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "중간 반경-넓은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "넓은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "아주 넓은 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
      "거대한 반경의 패시브 스킬에만 영향을 미침(매우 좁은 반경-거대한 반경)",
    ],
  },
  {
    language: "cmn-Hant",
    header: "傳奇詞綴",
    lines: [
      "只會影響極小範圍內的天賦（極小-巨大範圍）",
      "只會影響小範圍內的天賦（極小-巨大範圍）",
      "只會影響中至小範圍內的天賦（極小-巨大範圍）",
      "只會影響中範圍內的天賦（極小-巨大範圍）",
      "只會影響中至大範圍內的天賦（極小-巨大範圍）",
      "只會影響大範圍內的天賦（極小-巨大範圍）",
      "只會影響極大範圍內的天賦（極小-巨大範圍）",
      "只會影響巨大範圍內的天賦（極小-巨大範圍）",
    ],
  },
];

export const RING = "Only affects Passives in # Ring";

/**
 * Builds an advanced copy of the jewel with one modifier, in the loaded language. No copied text exists here in most
 * languages, so the item class and the lines about the limit and the radius are left out or replaced.
 */
export function jewelWithRing(header: string, line: string): string {
  const name = (namespace: "UNIQUE" | "ITEM", refName: string) =>
    present(ITEM_BY_REF(namespace, refName))[0].name;
  const { ITEM_CLASS, RARITY, RARITY_UNIQUE, ITEM_LEVEL } = CLIENT_STRINGS;
  return `${ITEM_CLASS}Jewels
${RARITY}${RARITY_UNIQUE}
${name("UNIQUE", "Controlled Metamorphosis")}
${name("ITEM", "Diamond")}
--------
${ITEM_LEVEL}84
--------
{ ${header} }
${line}
`;
}
