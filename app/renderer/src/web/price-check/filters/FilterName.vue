<template>
  <div class="filter-name">
    <button
      class="px-2 rounded border overflow-hidden text-ellipsis"
      :class="{
        'border-gray-500': showAsActive,
        'border-gray-900': !showAsActive,
      }"
      @click="toggleAccuracy"
    >
      {{ label }}
    </button>
    <button
      v-if="filters.corrupted"
      class="px-2"
      :class="
        filters.corrupted.value === true ? 'text-red-500' : 'text-gray-600'
      "
      @click="changeCorrupted"
    >
      {{ corruptedLabel }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ParsedItem } from "@/parser";
import type { ItemFilters } from "./interfaces";
import { CATEGORY_TO_TRADE_ID } from "../trade/pathofexile-trade";
import { tradeCategoryKey } from "./text-keys";

export default defineComponent({
  name: "FilterName",
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const { t } = useI18n();

    const label = computed(() => {
      const { filters } = props;
      const activeSearch =
        filters.searchRelaxed && !filters.searchRelaxed.disabled
          ? filters.searchRelaxed
          : filters.searchExact;

      if (activeSearch.name) {
        return activeSearch.name;
      }
      if (activeSearch.baseType) {
        return activeSearch.baseType;
      }
      const tradeId =
        activeSearch.category &&
        CATEGORY_TO_TRADE_ID.get(activeSearch.category);
      if (tradeId) {
        return t("item_category.prop", [t(tradeCategoryKey(tradeId))]);
      }

      return "??? Report if you see this text";
    });

    const showAsActive = computed(() => {
      const { filters } = props;
      return filters.searchRelaxed?.disabled;
    });

    function toggleAccuracy() {
      const { filters } = props;
      if (filters.searchRelaxed) {
        filters.searchRelaxed.disabled = !filters.searchRelaxed.disabled;
      }
    }

    const corruptedLabel = computed(() => {
      const value = props.filters.corrupted?.value;
      if (value === "any") {
        return `${t("item.corrupted")} / ${t("item.not_corrupted")}`;
      }
      return t(value ? "item.corrupted" : "item.not_corrupted");
    });

    /** Switches from not corrupted to both, from both to corrupted, and from corrupted to not corrupted. */
    function changeCorrupted() {
      const { corrupted } = props.filters;
      if (!corrupted) return;
      if (corrupted.value === "any") corrupted.value = true;
      else corrupted.value = corrupted.value ? false : "any";
    }

    return {
      t,
      label,
      showAsActive,
      toggleAccuracy,
      corruptedLabel,
      changeCorrupted,
    };
  },
});
</script>

<style lang="postcss">
.filter-name {
  @apply bg-gray-900 mb-2 rounded;
  line-height: 1.25rem;
  display: flex;
  justify-content: space-between;
  white-space: nowrap;
}
</style>
