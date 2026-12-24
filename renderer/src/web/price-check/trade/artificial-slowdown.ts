import { computed, shallowRef, triggerRef } from "vue";

// Only holds back showing results; requests are sent without waiting for it.
// This fork passes 0 everywhere, so results show as soon as they arrive.
export function artificialSlowdown(ms: number) {
  const isReady = shallowRef(false);
  let tmid: ReturnType<typeof setTimeout> | null = null;
  let datakey: unknown = null;

  return {
    reset(value: unknown = Symbol("unique value")) {
      if (datakey !== value) {
        datakey = value;
        if (tmid !== null) {
          clearTimeout(tmid);
          tmid = null;
        }
        isReady.value = false;
        // force reactivity, even if isReady was `false`
        triggerRef(isReady);
      }
    },
    isReady: computed(() => {
      if (tmid === null) {
        tmid = setTimeout(() => {
          isReady.value = true;
        }, ms);
      }

      return isReady.value;
    }),
  };
}
