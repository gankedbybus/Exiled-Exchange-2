import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import type { Config } from "@/web/Config";
import { jewelWithRing, RING, RING_SIZE_LINES } from "./ring-size-lines";

const DATA = path.join(__dirname, "../../public/data");
const hasStats = (folder: string) =>
  fs.existsSync(path.join(DATA, folder, "stats.ndjson"));

async function load(language: Config["language"]) {
  setupTests({ language });
  await init(language);
}

/** Returns the ring size that the parser reads, and the lines that it does not recognize. */
function read(text: string) {
  const item = parseClipboard(text)._unsafeUnwrap();
  expect(item.info.refName).toBe("Controlled Metamorphosis");
  const ring = item.statsByType.find(({ stat }) => stat.ref === RING);
  return {
    size: ring?.sources[0].contributes?.option,
    unknown: item.unknownModifiers.map(({ text }) => text),
  };
}

describe("the ring size of a Controlled Metamorphosis", () => {
  it("has lines here for every language with game data", () => {
    const tested = RING_SIZE_LINES.map(({ language }) => language);

    expect(new Set(tested)).toEqual(
      new Set(fs.readdirSync(DATA).filter(hasStats)),
    );
  });

  it.each(RING_SIZE_LINES)(
    "is read from the advanced copy for each size in $language",
    async ({ language, header, lines }) => {
      await load(language);

      expect(lines).toHaveLength(8);
      const found = lines.map((line) => read(jewelWithRing(header, line)));
      expect(found).toEqual(
        lines.map((_, i) => ({ size: i + 1, unknown: [] })),
      );
    },
  );

  it("is read from a line without the range", async () => {
    await load("en");
    const line = "Only affects Passives in Medium-Small Ring";

    expect(read(jewelWithRing("Unique Modifier", line))).toEqual({
      size: 3,
      unknown: [],
    });
  });
});
