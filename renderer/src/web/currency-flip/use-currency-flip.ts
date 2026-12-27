import { createGlobalState } from "@vueuse/core";
import { computed, shallowRef, watch } from "vue";
import { CLIENT_STRINGS } from "@/assets/data";
import { AppConfig } from "@/web/Config";
import { logToMain } from "@/web/background/log-to-main";
import { usePoeninja } from "@/web/background/Prices";
import { readText } from "@/web/expedition-prices/read-text";
import { parseReward } from "@/web/expedition-prices/reward-names";
import {
  gameDataIndex,
  rewardQuery,
} from "@/web/expedition-prices/reward-price";
import { canCapture } from "@/web/screen-reading/can-capture";
import { readGameWindow } from "@/web/screen-reading/game-frame";
import { useViewport } from "@/web/screen-reading/viewport";
import { type ExchangeReading, readExchange } from "./exchange-reader";
import { baseRate, findFlips, isBase, type PairRate } from "./flip-math";

/** How long a ratio counts after its reading, since the market moves. */
export const KEPT_MS = 15 * 60_000;
/** How long the panel stays without another key press. */
export const SHOWN_MS = 90_000;
// A ratio this many times off the price file's was probably read wrong
const FAR_OFF = 3;

/** Why the last key press gave no ratio. */
export type FlipProblem =
  | "no_exchange"
  | "no_ratio"
  | "no_base"
  | "windows_only"
  | "failed";

interface KeptRate extends PairRate {
  readAt: number;
  /** Whether the ratio is far from the one of the price file. */
  isFarOff: boolean;
}

/** Returns the English name of the item that a text names, or null when no item of the game data matches it. */
function itemNamed(text: string): string | null {
  const reward = parseReward(text, CLIENT_STRINGS.EXPEDITION_REWARD);
  const query = rewardQuery(gameDataIndex(), reward);
  return query?.ns === "ITEM" ? query.name : null;
}

/** Returns the app's one currency flip check: each key press reads the ratio of the pair that the exchange shows. */
export const useCurrencyFlip = createGlobalState(() => {
  const poeninja = usePoeninja();
  const viewport = useViewport();
  const kept = shallowRef<KeptRate[]>([]);
  const item = shallowRef<string | null>(null);
  const problem = shallowRef<{ text: FlipProblem; error: string } | null>(null);
  const place = shallowRef<ExchangeReading["window"] | null>(null);
  const isShown = shallowRef(false);
  let reading = false;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const valueOf = (name: string) =>
    poeninja.findPriceByQuery({ ns: "ITEM", name })?.primaryValue;

  function hide() {
    clearTimeout(hideTimer);
    isShown.value = false;
  }

  function show(text: FlipProblem | null, error = "") {
    problem.value = text && { text, error };
    isShown.value = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, SHOWN_MS);
  }

  function isFarOff({ want, have, wantAmount, haveAmount }: PairRate) {
    const usual = (valueOf(have) ?? NaN) / (valueOf(want) ?? NaN);
    const off = wantAmount / haveAmount / usual;
    return off > FAR_OFF || off < 1 / FAR_OFF;
  }

  function keep({ want, have, ratio }: ExchangeReading): FlipProblem | null {
    if (!isBase(want) && !isBase(have)) return "no_base";
    // A pair of two base currencies gives the rate between them, for the item that is checked
    if (!isBase(want)) item.value = want;
    else if (!isBase(have)) item.value = have;
    else item.value ??= want;
    if (!ratio) return "no_ratio";
    const rate = {
      want,
      have,
      wantAmount: ratio.want,
      haveAmount: ratio.have,
    };
    kept.value = [
      { ...rate, readAt: Date.now(), isFarOff: isFarOff(rate) },
      ...kept.value.filter((old) => old.want !== want || old.have !== have),
    ];
    return null;
  }

  async function read(): Promise<FlipProblem | null> {
    if (!canCapture()) return "windows_only";
    const now = Date.now();
    kept.value = kept.value.filter(({ readAt }) => now - readAt < KEPT_MS);
    poeninja.queuePricesFetch();
    const found = await readExchange(
      await readGameWindow(),
      viewport.value,
      async (image) => await readText(image),
      itemNamed,
    );
    place.value = found?.window ?? null;
    if (!found) return "no_exchange";
    return keep(found);
  }

  /** Reads the pair that the game shows, once per press of the hotkey, and shows its flips, or hides them without a pair. */
  async function press() {
    if (reading) return;
    reading = true;
    try {
      const wasShown = isShown.value;
      const missing = await read();
      // The player is done with the exchange, so the press closes the panel
      if (missing === "no_exchange" && wasShown) hide();
      else show(missing);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logToMain("warn", `Cannot read the Currency Exchange: ${message}`);
      show("failed", message);
    } finally {
      reading = false;
    }
  }

  watch(
    () => AppConfig().leagueId,
    () => {
      kept.value = [];
      item.value = null;
      hide();
    },
  );

  const rates = computed(() =>
    kept.value.filter(
      ({ want, have }) => want === item.value || have === item.value,
    ),
  );

  /** The value of one of each other base currency in Chaos Orbs, for the panel: read from the game, else the price file's. */
  const baseRates = computed(() => {
    void poeninja.loadedAt.value;
    return ["Divine Orb", "Exalted Orb"].flatMap((name) => {
      const rate = baseRate(name, "Chaos Orb", kept.value, valueOf);
      return rate ? [{ name, ...rate }] : [];
    });
  });

  const flips = computed(() => {
    // findPriceByQuery is not reactive, so this reads the load time
    void poeninja.loadedAt.value;
    return item.value === null
      ? []
      : findFlips(item.value, kept.value, valueOf);
  });

  return {
    isShown,
    item,
    rates,
    baseRates,
    flips,
    problem,
    place,
    press,
    hide,
  };
});
