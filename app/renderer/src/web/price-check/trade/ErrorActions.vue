<template>
  <button class="btn" @click="$emit('retry')">{{ t("Retry") }}</button>
  <button class="btn" @click="signIn">{{ t("Sign in") }}</button>
  <button class="btn" @click="openBrowser">{{ t("Browser") }}</button>
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";
import { useI18n } from "vue-i18n";
import { injectShowBrowser } from "@/web/overlay/injections";
import {
  builtInBrowserLink,
  defaultBrowserLink,
  type TradePage,
} from "./trade-page";

/** The buttons of a failed search. */
export default defineComponent({
  props: {
    getPage: {
      type: Function as PropType<() => TradePage>,
      required: true,
    },
  },
  emits: ["retry"],
  setup(props) {
    const showBrowser = injectShowBrowser();
    const { t } = useI18n();

    return {
      t,
      // The searches use the sign-in of the built-in browser only
      signIn() {
        showBrowser(builtInBrowserLink(props.getPage()));
      },
      async openBrowser() {
        window.open(await defaultBrowserLink(props.getPage()));
      },
    };
  },
});
</script>
