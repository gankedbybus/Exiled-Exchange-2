<template>
  <div :class="$style.panel" :style="style">
    <div class="mb-1 text-gray-400">{{ t(":title") }}</div>
    <div v-if="problem" class="text-orange-300">
      {{ t(PROBLEMS[problem.text], { key, error: problem.error }) }}
    </div>
    <template v-if="item">
      <div class="text-base text-gray-100">{{ item }}</div>
      <div
        v-for="rate of rates"
        :key="`${rate.want}/${rate.have}`"
        :class="rate.isFarOff ? 'text-orange-300' : 'text-gray-400'"
      >
        {{ t(rate.want === item ? ":buy_rate" : ":sell_rate") }}
        {{ amount(rate.wantAmount) }} {{ short(rate.want) }} :
        {{ amount(rate.haveAmount) }} {{ short(rate.have) }}
        <span v-if="rate.isFarOff">{{ t(":far_off") }}</span>
      </div>
      <div v-for="base of baseRates" :key="base.name" class="text-gray-500">
        1 {{ short(base.name) }} = {{ amount(base.rate) }}
        {{ short("Chaos Orb") }}
        {{ t(SOURCES[base.source]) }}
      </div>
      <template v-if="best">
        <div class="mt-2 text-lg" :class="COLORS[best.result]">
          {{ percent(best.margin) }} {{ t(RESULTS[best.result]) }}
        </div>
        <div class="text-gray-100">
          <div>{{ t(":spend", [amount(best.stake), short(best.start)]) }}</div>
          <div>
            {{ t(":buy", [amount(best.stake * best.bought), best.item]) }}
          </div>
          <div>
            {{ t(":sell", [amount(best.stake * best.sold), short(best.end)]) }}
          </div>
          <div>
            {{
              t(":back", [amount(best.stake * best.back), short(best.start)])
            }}
          </div>
        </div>
        <div :class="COLORS[best.result]">
          {{
            t(":gain", [signed(best.stake * best.margin), short(best.start)])
          }}
        </div>
        <div v-if="others.length" class="mt-2">
          <div class="text-gray-400">{{ t(":others") }}</div>
          <div
            v-for="flip of others"
            :key="`${flip.start}/${flip.end}`"
            :class="COLORS[flip.result]"
          >
            {{ t(":route", [short(flip.start), short(flip.end)]) }}
            {{ percent(flip.margin) }} {{ t(RESULTS[flip.result]) }}
          </div>
        </div>
      </template>
      <div v-else-if="rates.length" class="mt-2 text-gray-300">
        {{ t(next.side === "buy" ? ":next_buy" : ":next_sell", next) }}
      </div>
      <div v-else class="mt-2 text-orange-300">
        {{ t(":no_rates", { key }) }}
      </div>
    </template>
    <div class="mt-2 border-t border-gray-700 pt-1 text-gray-400">
      {{ t(":close_hint", { key }) }}
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { AppConfig } from "@/web/Config";
import { useI18nNs } from "@/web/i18n";
import { useViewport } from "@/web/screen-reading/viewport";
import {
  exampleStake,
  type FlipResult,
  flipResult,
  nextTrade,
  type RateSource,
} from "./flip-math";
import { type FlipProblem, useCurrencyFlip } from "./use-currency-flip";

const WIDTH = 300;
const GAP = 8;

const COLORS: Record<FlipResult, string> = {
  "worth-it": "text-green-400",
  "marginal": "text-yellow-300",
  "loss": "text-red-400",
  "check": "text-orange-300",
};
const RESULTS: Record<FlipResult, string> = {
  "worth-it": ":worth_it",
  "marginal": ":marginal",
  "loss": ":loss",
  "check": ":check",
};
const SOURCES: Record<RateSource, string> = {
  read: ":read",
  opposite: ":opposite",
  hourly: ":hourly",
};
const PROBLEMS: Record<FlipProblem, string> = {
  no_exchange: ":no_exchange",
  no_ratio: ":no_ratio",
  no_base: ":no_base",
  windows_only: ":windows_only",
  failed: ":failed",
};
const SHORT: Partial<Record<string, string>> = {
  "Chaos Orb": "chaos",
  "Divine Orb": "div",
  "Exalted Orb": "ex",
};

const amount = (value: number) => String(Number(value.toPrecision(4)));

/** The flips of the item that the last key press read, the best one in full, beside the Currency Exchange. */
export default defineComponent({
  setup() {
    const { t } = useI18nNs("currency_flip");
    const { item, rates, baseRates, flips, problem, place } = useCurrencyFlip();
    const viewport = useViewport();

    return {
      t,
      item,
      rates,
      baseRates,
      problem,
      COLORS,
      PROBLEMS,
      SOURCES,
      RESULTS,
      key: computed(() => AppConfig().screenReading.flipKey ?? ""),
      next: computed(() => {
        const { side, currencies } = nextTrade(item.value ?? "", rates.value);
        return {
          side,
          item: item.value,
          currencies: currencies.join(" / "),
          key: AppConfig().screenReading.flipKey,
        };
      }),
      best: computed(() => {
        const flip = flips.value.at(0);
        return (
          flip && {
            ...flip,
            result: flipResult(flip),
            stake: exampleStake(flip),
          }
        );
      }),
      others: computed(() =>
        flips.value
          .slice(1)
          .map((flip) => ({ ...flip, result: flipResult(flip) })),
      ),
      style: computed(() => {
        const right = viewport.value.width - WIDTH - GAP;
        const left = place.value
          ? place.value.left + place.value.width + GAP
          : right;
        return {
          width: `${WIDTH}px`,
          left: `${Math.max(0, Math.min(right, left))}px`,
          top: `${Math.max(GAP, place.value?.top ?? viewport.value.height / 3)}px`,
        };
      }),
      short: (name: string) => SHORT[name] ?? name,
      amount,
      signed: (value: number) => `${value > 0 ? "+" : ""}${amount(value)}`,
      percent: (margin: number) =>
        `${margin > 0 ? "+" : ""}${(margin * 100).toFixed(1)}%`,
    };
  },
});
</script>

<style lang="postcss" module>
.panel {
  @apply absolute rounded border border-gray-600 bg-gray-900/90 px-3 py-2;
  @apply text-sm leading-snug;
  pointer-events: none;
}
</style>
