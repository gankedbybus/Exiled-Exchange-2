import { computed, shallowRef } from "vue";
import { AppConfig, pushHostConfig, saveConfig } from "@/web/Config";
import type { PriceCheckWidget } from "@/web/overlay/widgets";

/**
 * Holds back a page of the built-in browser while its setting is off, until the user accepts the warning. That turns
 * the setting on, since main deletes what the pages store only after the setting went off.
 */
export function useBrowserWarning(
  config: () => Pick<PriceCheckWidget, "builtinBrowser">,
  open: (url: string) => void,
) {
  const heldUrl = shallowRef<string | null>(null);

  return {
    isWarningShown: computed(() => heldUrl.value !== null),
    showPage(url: string) {
      if (config().builtinBrowser) open(url);
      else heldUrl.value = url;
    },
    acceptWarning() {
      const url = heldUrl.value;
      if (url === null) return;
      heldUrl.value = null;
      config().builtinBrowser = true;
      // Main has to know it before the page stores anything
      pushHostConfig();
      saveWithWindowClosed();
      open(url);
    },
    dismissWarning() {
      heldUrl.value = null;
    },
  };
}

/** Saves the settings while the price check window is open, for a user who quits without closing it. */
function saveWithWindowClosed() {
  const config = AppConfig();
  // saveConfig() sends nothing while an exclusive widget, such as this window, is shown
  const widgets = config.widgets.map((widget) =>
    widget.wmType === "price-check"
      ? { ...widget, wmWants: "hide" as const }
      : widget,
  );
  saveConfig({ ...config, widgets });
}
