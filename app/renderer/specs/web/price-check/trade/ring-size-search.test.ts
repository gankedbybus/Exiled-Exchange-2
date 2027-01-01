import { beforeEach, describe, expect, it } from "vitest";
import { createTestCreateOptions } from "@specs/helper";
import { jewelWithRing, RING } from "@specs/Parser/ring-size-lines";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";

const RING_ID = "explicit.stat_3642528642";
const SIZES = [
  "Very Small",
  "Small",
  "Medium-Small",
  "Medium",
  "Medium-Large",
  "Large",
  "Very Large",
  "Massive",
];

/** Returns the filter of the ring size and the stats of the search with it, on or off as `change` leaves it. */
function search(
  size: string,
  change?: (filter: { disabled: boolean }) => void,
) {
  const line = `Only affects Passives in ${size} Ring`;
  const item = parseClipboard(
    jewelWithRing("Unique Modifier", line),
  )._unsafeUnwrap();
  const [{ filters, stats }] = createPresets(
    item,
    createTestCreateOptions(),
  ).presets;
  const ring = present(stats.find(({ statRef }) => statRef === RING));
  change?.(ring);
  const { query } = createTradeRequest(filters, stats, item);
  const sent = query.stats
    .flatMap((group) => group.filters)
    .filter(({ id }) => id.startsWith(RING_ID));
  return { ring, sent };
}

describe("the search of a Controlled Metamorphosis", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each(SIZES.map((size, i) => [size, i + 1] as const))(
    "finds only jewels with its %s ring, by the trade site's id %i",
    (size, value) => {
      const { ring, sent } = search(size);

      expect(ring).toMatchObject({ disabled: false, option: { value } });
      expect(ring.hidden).toBeUndefined();
      expect(sent).toEqual([
        { id: `${RING_ID}|${value}`, value: {}, disabled: false },
      ]);
    },
  );

  it("finds every ring size with the filter off", () => {
    const { sent } = search("Large", (filter) => {
      filter.disabled = true;
    });

    expect(sent.filter(({ disabled }) => !disabled)).toEqual([]);
  });
});
