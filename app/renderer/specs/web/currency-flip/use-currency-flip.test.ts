import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  makeConfigReactive,
  setupFetchMock,
  setupTests,
} from "@specs/vitest.setup";
import type { DbQuery } from "@/web/background/Prices";
import { exchangeFrame, exchangeLines } from "./exchange";

const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Electron/44.9.3";
const PRICES: Record<string, number> = {
  "Divine Orb": 1,
  "Chaos Orb": 1 / 26.5,
  "Exalted Orb": 1 / 299,
  "Orb of Alchemy": 1 / 53,
};

/** The game: the pair and the ratio that its window shows, and how often the page read it. */
const game = vi.hoisted(() => ({
  pair: ["", ""],
  ratio: "",
  readings: 0,
  failure: null as Error | null,
}));

vi.mock("@/web/screen-reading/game-frame", () => ({
  readGameWindow: async () => {
    game.readings += 1;
    if (game.failure) throw game.failure;
    return exchangeFrame();
  },
}));
vi.mock("@/web/expedition-prices/read-text", () => ({
  readText: async () => {
    const [want, have] = game.pair;
    return { lines: exchangeLines(want, have) };
  },
}));
vi.mock("@/web/currency-flip/ratio-digits", () => ({
  readRatioText: () => game.ratio || null,
}));
vi.mock("@/web/background/Prices", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  usePoeninja: () => ({
    loadedAt: { value: 1 },
    findPriceByQuery: ({ name }: DbQuery) =>
      name in PRICES ? { primaryValue: PRICES[name] } : null,
    queuePricesFetch: () => {},
  }),
}));

async function start(userAgent = WINDOWS) {
  vi.stubGlobal("navigator", { userAgent });
  const { Host } = await import("@/web/background/IPC");
  Object.defineProperty(Host, "isElectron", {
    value: true,
    configurable: true,
  });
  (await import("@/web/background/TradeData")).connectTradeLists();
  await (await import("@/assets/data")).init("en");
  const { useCurrencyFlip } = await import(
    "@/web/currency-flip/use-currency-flip"
  );
  const flip = useCurrencyFlip();
  return {
    ...flip,
    async read(want: string, have: string, ratio: string) {
      game.pair = [want, have];
      game.ratio = ratio;
      await flip.press();
    },
  };
}

async function panelText(): Promise<string> {
  const { default: FlipPanel } = await import(
    "@/web/currency-flip/FlipPanel.vue"
  );
  const { init } = await import("@/web/i18n");
  const app = createSSRApp(FlipPanel).use(await init("en"));
  const html = await renderToString(app);
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  setupTests();
  makeConfigReactive();
  setupFetchMock();
  Object.assign(game, { readings: 0, failure: null });
  vi.stubGlobal("window", {
    innerWidth: 2560,
    innerHeight: 1440,
    devicePixelRatio: 1,
    addEventListener: () => {},
  });
  vi.stubGlobal("document", { documentElement: { lang: "" } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the hotkey that checks a currency flip", () => {
  it("gives the best flip after the item was read against two currencies", async () => {
    const { read, flips, problem, isShown } = await start();
    expect(isShown.value).toBe(false);

    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(isShown.value).toBe(true);
    expect(problem.value).toBeNull();
    expect(flips.value).toEqual([]);

    await read("Divine Orb", "Orb of Alchemy", "1 : 50");
    expect(flips.value[0]).toMatchObject({
      start: "Chaos Orb",
      end: "Divine Orb",
    });
    expect(flips.value[0].margin).toBeCloseTo(0.06);
    expect(game.readings).toBe(2);
    const text = await panelText();
    expect(text).toContain("Orb of Alchemy");
    expect(text).toContain("+6.0%");
    expect(text).toContain("1 div = 26.5 chaos (hourly price)");
    expect(text).toMatch(
      /Spend 50 chaos .*Buy about 100 Orb of Alchemy .*Sell for about 2 div .*Worth about 53 chaos .*Gain: \+3 chaos/,
    );
  });

  it("sells for Divine Orbs what Chaos Orbs bought, and never the other way round", async () => {
    const { read, flips } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "1 : 2");
    expect(await panelText()).toContain(
      "I Want: Divine Orb / Exalted Orb. I Have: Orb of Alchemy.",
    );
    await read("Divine Orb", "Orb of Alchemy", "1 : 14.71");
    expect(flips.value.map(({ start, end }) => [start, end])).toEqual([
      ["Chaos Orb", "Divine Orb"],
    ]);
    const text = await panelText();
    expect(text).toMatch(/Buy: 1 Orb of Alchemy : 2 chaos/);
    expect(text).toMatch(/Sell: 1 div : 14.71 Orb of Alchemy/);
  });

  it("buys Perfect Orbs of Augmentation with Exalted Orbs and sells them for Chaos Orbs", async () => {
    const { read, item } = await start();
    const augs = "Perfect Orb of Augmentation";
    await read(augs, "Exalted Orb", "1 : 20");
    expect(await panelText()).toContain(
      `I Want: Chaos Orb / Divine Orb. I Have: ${augs}.`,
    );
    await read("Chaos Orb", augs, "2 : 1");
    expect(item.value).toBe(augs);
    const text = await panelText();
    // 2 chaos are worth 2 * 299 / 26.5 exalted
    expect(text).toContain("+12.8% worth it");
    expect(text).toMatch(
      /Spend 20 ex .*Buy about 1 Perfect Orb of Augmentation .*Sell for about 2 chaos .*Worth about 22.57 ex/,
    );
    expect(text).not.toContain("Other routes:");
  });

  it("lists the other routes under the best one", async () => {
    const { read } = await start();
    await read("Orb of Alchemy", "Exalted Orb", "1 : 5");
    await read("Chaos Orb", "Orb of Alchemy", "1 : 2.2");
    await read("Divine Orb", "Orb of Alchemy", "1 : 50");
    const text = await panelText();
    expect(text).toMatch(/\+19.6% worth it .*Sell for about \S+ div/);
    expect(text).toContain(
      "Other routes: Buy with ex, sell for chaos: +2.6% marginal",
    );
  });

  it("says that the item has no ratio after one that it could not read", async () => {
    const { read } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "");
    await read("Divine Orb", "Chaos Orb", "1 : 25");
    const text = await panelText();
    expect(text).toContain("No ratio of this item was read yet.");
    expect(text).not.toContain("Now the");
    expect(text).toContain("1 div = 25 chaos (from the opposite direction)");
  });

  it("keeps the item when the rate between two currencies is read", async () => {
    const { read, item, flips } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    await read("Divine Orb", "Orb of Alchemy", "1 : 50");
    await read("Divine Orb", "Chaos Orb", "1 : 25");
    expect(item.value).toBe("Orb of Alchemy");
    expect(flips.value[0].baseSource).toBe("opposite");
    expect(flips.value[0].margin).toBeCloseTo(0);
  });

  it("marks a ratio far from the usual price", async () => {
    const { read, rates } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "20 : 1");
    expect(rates.value[0].isFarOff).toBe(true);
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(rates.value).toHaveLength(1);
    expect(rates.value[0].isFarOff).toBe(false);
  });

  it("drops a ratio after 15 minutes, and hides the panel after 90 seconds", async () => {
    const { read, flips, isShown } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    await vi.advanceTimersByTimeAsync(90_000);
    expect(isShown.value).toBe(false);
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    await read("Divine Orb", "Orb of Alchemy", "1 : 50");
    expect(flips.value).toEqual([]);
  });

  it("forgets the ratios of another league", async () => {
    const { read, rates, isShown } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    const config = await import("@/web/Config");
    config.AppConfig().leagueId = "Another league";
    await (await import("vue")).nextTick();
    expect(rates.value).toEqual([]);
    expect(isShown.value).toBe(false);
  });

  it.each([
    ["Doryani", "Chaos Orb", "1 : 2", "no_exchange"],
    ["Orb of Alchemy", "Chaos Orb", "", "no_ratio"],
    ["Orb of Alchemy", "Orb of Chance", "1 : 2", "no_base"],
  ])(
    "says why %s for %s at %s gives nothing",
    async (want, have, ratio, text) => {
      const { read, problem, flips, place } = await start();
      await read(want, have, ratio);
      expect(place.value === null).toBe(text === "no_exchange");
      expect(problem.value?.text).toBe(text);
      expect(await panelText()).toContain("To close: Esc, or");
      expect(flips.value).toEqual([]);
    },
  );

  it("closes the panel at a press without the exchange, and says why at the next one", async () => {
    const { read, rates, problem, isShown } = await start();
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    await read("Doryani", "Stash", "");
    expect(isShown.value).toBe(false);

    await read("Doryani", "Stash", "");
    expect(isShown.value).toBe(true);
    expect(problem.value?.text).toBe("no_exchange");
    await read("Doryani", "Stash", "");
    expect(isShown.value).toBe(false);

    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(isShown.value).toBe(true);
    expect(rates.value).toHaveLength(1);
  });

  it("shows a failed reading, and can read again", async () => {
    const { read, problem } = await start();
    game.failure = new Error("no picture");
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(problem.value).toEqual({ text: "failed", error: "no picture" });
    game.failure = null;
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(problem.value).toBeNull();
  });

  it("reads nothing outside Windows", async () => {
    const { read, problem } = await start("Mozilla/5.0 (X11; Linux x86_64)");
    await read("Orb of Alchemy", "Chaos Orb", "2 : 1");
    expect(problem.value?.text).toBe("windows_only");
    expect(game.readings).toBe(0);
  });
});
