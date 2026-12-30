import { beforeEach, expect, it, vi } from "vitest";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { Host } from "@/web/background/IPC";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { withEnabledStats } from "@/web/price-check/trade/enabled-stats";
import {
  createTradeRequest,
  requestTradeResultList,
} from "@/web/price-check/trade/pathofexile-trade";
import { createTestCreateOptions } from "@specs/helper";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";

const WAND = `Item Class: Wands
Rarity: Magic
Siphoning Wand of the Prodigy
--------
Requires: Level 78, 150 Int
--------
Item Level: 81
--------
Grants Skill: Level 18 Power Siphon
--------
{ Suffix Modifier "of the Prodigy" (Tier: 1) }
+31(31-33) to Intelligence
`;
const SKILL = { id: "skill.power_siphon", value: { min: 18 }, disabled: false };
const INTELLIGENCE = {
  id: "explicit.stat_328541901",
  value: { min: 31 },
  disabled: false,
};
const OPEN_PREFIX = {
  id: "pseudo.pseudo_number_of_empty_prefix_mods",
  value: { min: 1 },
  disabled: false,
};

beforeEach(async () => {
  setupTests();
  await init("en");
});

/** Returns the wand's Base item search. */
function search(unticked: string[]) {
  const item = parseClipboard(WAND)._unsafeUnwrap();
  const { presets } = createPresets(item, {
    ...createTestCreateOptions(),
    searchStatRange: 1,
    defaultAllSelected: true,
  });
  const { filters, stats } = present(
    presets.find(({ id }) => id === "filters.preset_base_item"),
  );
  for (const stat of stats) {
    if (unticked.includes(stat.tradeId[0])) stat.disabled = true;
  }
  return createTradeRequest(filters, stats, item);
}

/** Returns the stats that the trade site receives. */
async function send(body: ReturnType<typeof search>) {
  const sent: string[] = [];
  vi.mocked(Host.proxy).mockImplementation(async (_url, init) => {
    sent.push(String(init?.body));
    return new Response('{ "id": "query", "result": [], "total": 0 }');
  });
  await requestTradeResultList(body, "Standard");
  return (JSON.parse(present(sent[0])) as typeof body).query.stats;
}

it("asks for the open slot in the same group as the other filters", () => {
  const { stats } = withEnabledStats(search([])).query;

  expect(stats).toEqual([
    { type: "and", filters: [OPEN_PREFIX, SKILL, INTELLIGENCE] },
  ]);
});

it("leaves an unticked filter out of the request but not out of the page's link", async () => {
  const body = search(["item.has_empty_modifier"]);

  expect(await send(body)).toEqual([
    { type: "and", filters: [SKILL, INTELLIGENCE] },
  ]);
  expect(body.query.stats[0].filters).toContainEqual({
    ...OPEN_PREFIX,
    disabled: true,
  });
});

it("keeps the first group when every stat filter is unticked", () => {
  const body = search(["item.has_empty_modifier", SKILL.id, INTELLIGENCE.id]);

  expect(withEnabledStats(body).query.stats).toEqual([
    { type: "and", filters: [] },
  ]);
});

it("leaves out a disabled group and a group with only disabled filters", () => {
  const group = (disabled: boolean, stat: boolean) => ({
    disabled,
    filters: [{ disabled: stat }],
  });
  const stats = [
    group(false, false),
    group(true, false),
    group(false, true),
    group(false, false),
  ];

  expect(withEnabledStats({ query: { stats } }).query.stats).toEqual([
    stats[0],
    stats[3],
  ]);
});
