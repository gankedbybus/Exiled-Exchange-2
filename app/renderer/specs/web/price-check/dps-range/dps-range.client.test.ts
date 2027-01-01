import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { h, nextTick, reactive } from "vue";
import { FakeDocument } from "@specs/fake-input";
import {
  createApp,
  descendants,
  fakeNode,
  type FakeNode,
} from "@specs/fake-page";
import { createTestCreateOptions } from "@specs/helper";
import { BowThreeAugments, RareDagger } from "@specs/Parser/items";
import {
  defaultConfigMock,
  priceCheckWidgetMock,
  setupTests,
} from "@specs/vitest.setup";
import { init as loadGameData } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { init } from "@/web/i18n";
import { createPresets } from "@/web/price-check/filters/create-presets";
import FiltersBlock from "@/web/price-check/filters/FiltersBlock.vue";

// The fake page has no layout, which tippy.js reads to place a tooltip
vi.mock("tippy.js", () => ({ default: () => ({ destroy: () => {} }) }));
// Its list needs more of a page than the fake one has
vi.mock("@/web/price-check/item-editor/ItemEditorV2.vue", () => ({
  default: { render: () => null },
}));

let body: FakeNode;
let unmount: () => void;

beforeEach(async () => {
  setupTests();
  vi.stubGlobal("Document", FakeDocument);
  vi.stubGlobal("ShadowRoot", EventTarget);
  vi.stubGlobal("document", new FakeDocument());
  await loadGameData("en");
  body = fakeNode("body");
});

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

/** Shows the filters of an item with the setting on or off, and returns the item. */
async function show(rawText: string, showDpsRange: boolean) {
  defaultConfigMock({ widgets: [priceCheckWidgetMock({ showDpsRange })] });
  const item = reactive(parseClipboard(rawText)._unsafeUnwrap());
  const [{ id, filters, stats }] = createPresets(
    item,
    createTestCreateOptions(),
  ).presets;
  const presets = [{ id, active: true }];
  const app = createApp({
    render: () => h(FiltersBlock, { presets, filters, stats, item }),
  });
  app.use(await init("en"));
  app.mount(body);
  unmount = () => app.unmount();
  return item;
}

const shownText = () =>
  descendants(body)
    .map(({ tag, text }) => (tag === "#text" ? text : ""))
    .join(" ")
    .replace(/\s+/g, " ");

it("shows the DPS that a Divine Orb can give a weapon, at 20% quality", async () => {
  await show(RareDagger.rawText, true);

  expect(shownText()).toContain(
    "DPS Q 20% Current 427 Min 360 Avg 408 Max 458",
  );
});

it("follows a change of the item", async () => {
  const item = await show(RareDagger.rawText, true);

  item.quality = 25;
  item.weaponPHYSICAL = 247.5;
  await nextTick();

  expect(shownText()).toContain(
    "DPS Q 25% Current 445 Min 375 Avg 425 Max 477",
  );
});

it.each([
  ["for a corrupted weapon", BowThreeAugments, true],
  ["with the setting off", RareDagger, false],
])("shows no range %s", async (_, { rawText }, isOn) => {
  await show(rawText, isOn);

  expect(shownText()).toContain("Physical DPS");
  expect(shownText()).not.toContain("Avg");
});
