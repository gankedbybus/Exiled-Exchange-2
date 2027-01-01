<template>
  <div class="m-4 p-2 bg-orange-600 text-white rounded shrink-0" role="alert">
    <p>{{ t(":builtin_browser_warning") }}</p>
    <div class="mt-2 flex gap-x-2">
      <button class="btn" @click="emit('accept')">
        {{ t(":enable_browser") }}
      </button>
      <button class="btn" @click="emit('cancel')">{{ t("Cancel") }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18nNs } from "@/web/i18n";

/** The warning of the built-in browser's setting, with a button that turns the setting on. */
const emit = defineEmits<{ accept: []; cancel: [] }>();

const { t } = useI18nNs("price_check");
</script>
