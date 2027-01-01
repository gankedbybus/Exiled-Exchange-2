/** What main did with the data of the built-in browser after the user turned that browser off. */

import { shallowRef } from "vue";
import { Host } from "@/web/background/IPC";
import { useSiteSignIn } from "@/web/setup/site-sign-in";
import { forgetAppSignIn } from "../trade/trade-route";

/** Whether main could not delete it, which the settings say under the switch. */
export const isStoredDataLeft = shallowRef(false);

/** Makes this page find out again whether the app is signed in, each time after main deleted the sign-in. */
export function connectStoredData(): void {
  Host.onEvent("MAIN->CLIENT::built-in-browser-data", ({ isLeft }) => {
    isStoredDataLeft.value = isLeft;
    if (isLeft) return;
    forgetAppSignIn();
    useSiteSignIn().forget();
  });
}
