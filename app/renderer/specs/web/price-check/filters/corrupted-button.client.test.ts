import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { h, nextTick, reactive } from "vue";
import {
  createApp,
  descendants,
  fakeNode,
  type FakeNode,
} from "@specs/fake-page";
import { createTestCreateOptions } from "@specs/helper";
import { RareItem } from "@specs/Parser/items";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";
import { init as loadGameData } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { init } from "@/web/i18n";
import { createPresets } from "@/web/price-check/filters/create-presets";
import FilterName from "@/web/price-check/filters/FilterName.vue";

let body: FakeNode;
let unmount: () => void;

beforeEach(async () => {
  setupTests();
  vi.stubGlobal("document", { documentElement: { lang: "" } });
  await loadGameData("en");
  body = fakeNode("body");
});

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

const button = () =>
  present(descendants(body).findLast(({ tag }) => tag === "button"));
const label = () =>
  descendants(button())
    .map(({ text }) => text)
    .join("")
    .trim();

/** Shows the name and the corrupted button of an item, and returns its filters. */
async function show(itemText: string) {
  const item = parseClipboard(itemText)._unsafeUnwrap();
  const [preset] = createPresets(item, createTestCreateOptions()).presets;
  const filters = reactive(preset.filters);
  const app = createApp({ render: () => h(FilterName, { filters, item }) });
  app.use(await init("en"));
  app.mount(body);
  unmount = () => app.unmount();
  return filters;
}

const CYCLE = [
  ["Not Corrupted", false],
  ["Corrupted / Not Corrupted", "any"],
  ["Corrupted", true],
] as const;

it.each([
  ["a corrupted item", `${RareItem.rawText}--------\nCorrupted\n`, 2],
  ["an item that is not corrupted", RareItem.rawText, 0],
])(
  "names what the search asks for and changes it, for %s",
  async (_name, text, start) => {
    const filters = await show(text);

    for (let clicks = 0; clicks <= CYCLE.length; clicks += 1) {
      const [name, value] = CYCLE[(start + clicks) % CYCLE.length];
      expect(label()).toBe(name);
      expect(filters.corrupted).toEqual({ value });

      (button().props.onClick as () => void)();
      await nextTick();
    }
  },
);
