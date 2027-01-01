<template>
  <div
    v-if="range"
    class="mb-4 px-2 py-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-gray-900 rounded leading-none text-gray-500"
  >
    <span class="mr-auto">
      {{ t("dps_range.dps") }}
      <span class="text-xs">{{ t("item.prop_quality", [quality]) }}</span>
    </span>
    <span v-for="{ label, value } in values" :key="label"
      >{{ label }} <span class="text-gray-200">{{ value }}</span></span
    >
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ParsedItem } from "@/parser";
import { priceCheckConfig } from "../price-check-config";
import { dpsRange } from "./dps-range";

const props = defineProps<{ item: ParsedItem }>();

const { t } = useI18n();

const range = computed(() =>
  priceCheckConfig().showDpsRange ? dpsRange(props.item) : null,
);
const quality = computed(() => Math.max(20, props.item.quality ?? 0));
const values = computed(() => {
  if (!range.value) return [];
  const { current, min, average, max } = range.value;
  return [
    { label: t("dps_range.current"), value: current },
    { label: t("dps_range.min"), value: min },
    { label: t("dps_range.average"), value: average },
    { label: t("dps_range.max"), value: max },
  ];
});
</script>
