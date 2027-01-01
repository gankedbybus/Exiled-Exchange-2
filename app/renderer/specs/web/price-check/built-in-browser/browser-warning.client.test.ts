import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, nextTick, reactive, ref } from "vue";
import {
  createApp,
  descendants,
  fakeNode,
  type FakeNode,
} from "@specs/fake-page";
import { present } from "@specs/present";
import { priceCheckWidgetMock, setupTests } from "@specs/vitest.setup";
import { init as loadGameData } from "@/assets/data";
import { type Config, pushHostConfig, saveConfig } from "@/web/Config";
import { init } from "@/web/i18n";
import { injectShowBrowser } from "@/web/overlay/injections";
import PriceCheckWindow from "@/web/price-check/PriceCheckWindow.vue";

const PAGE = "https://www.pathofexile.com/trade2/search/poe2/Standard";
const WARNING = "can steal my POESESSID";

// PriceTrend.vue imports vue3-apexcharts, which reads window when it loads; no test draws a chart
vi.mock("vue3-apexcharts", () => ({ default: {} }));

// The real host, which passes an event of the page on to its listeners without main
vi.mock("@/web/background/IPC", (importOriginal) => importOriginal<object>());

/** What the "Browser" button of an error calls. */
let clickBrowser: (url: string) => void;
// Stands in for the parts of the window that have such a button
vi.mock("@/web/price-check/BackgroundInfo.vue", () => ({
  default: {
    setup() {
      clickBrowser = injectShowBrowser();
      return () => null;
    },
  },
}));

describe("the Browser button of an error", () => {
  let body: FakeNode;
  let config: ReturnType<typeof priceCheckWidgetMock>;
  let unmount: () => void;
  /** The setting in each message to main and each saved file, and the pages that opened, in their order. */
  let events: string[];

  async function openWindow(builtinBrowser: boolean) {
    config = reactive(priceCheckWidgetMock({ builtinBrowser }));
    setupTests({ fontSize: 16, widgets: [config] });
    events = [];
    vi.mocked(pushHostConfig).mockImplementation(() => {
      events.push(`setting ${String(config.builtinBrowser)}`);
    });
    vi.mocked(saveConfig).mockImplementation((saved) => {
      const [widget] = present(saved as Config | undefined).widgets;
      const { builtinBrowser, wmWants } = widget as typeof config;
      events.push(`file ${String(builtinBrowser)}, window ${wmWants}`);
    });
    const app = createApp(PriceCheckWindow, { config });
    app.use(await init("en"));
    app.provide("wm", {
      size: ref({ width: 2560, height: 1440 }),
      active: ref(false),
      poePanelWidth: computed(() => 887),
      widgets: ref([]),
      show: () => {},
      hide: () => {},
      setFlag: (_id: number, flag: string, isOn: boolean) => {
        const others = config.wmFlags.filter((each) => each !== flag);
        if (isOn && flag === "has-browser") events.push("page opens");
        config.wmFlags = isOn ? [...others, flag] : others;
      },
    });
    body = fakeNode("body");
    app.mount(body);
    unmount = () => app.unmount();
    await nextTick();
    config.wmWants = "show";
    config.wmFlags = [];
    await nextTick();
  }

  beforeEach(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("document", { documentElement: { lang: "" } });
    vi.stubGlobal("window", { screenX: 0, screenY: 0, devicePixelRatio: 1 });
    setupTests();
    await loadGameData("en");
  });

  afterEach(() => {
    unmount();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const textOf = (node: FakeNode) =>
    descendants(node)
      .map(({ text }) => text)
      .join("");
  const page = () => descendants(body).find(({ tag }) => tag === "webview");

  async function press(name: string) {
    const button = descendants(body).find(
      (node) => node.tag === "button" && textOf(node).trim() === name,
    );
    (present(button).props.onClick as () => void)();
    await nextTick();
    await nextTick();
  }

  async function askForPage() {
    clickBrowser(PAGE);
    await nextTick();
    await nextTick();
  }

  it("shows the warning and opens nothing while the setting is off", async () => {
    await openWindow(false);
    await askForPage();

    expect(textOf(body)).toContain(WARNING);
    expect(page()).toBeUndefined();
    expect(events).toEqual([]);
    expect(config.builtinBrowser).toBe(false);
  });

  it("turns the setting on, tells main, saves it and then opens the page", async () => {
    await openWindow(false);
    await askForPage();
    await press("Enable builtin browser");

    expect(config.builtinBrowser).toBe(true);
    expect(events).toEqual([
      "setting true",
      "file true, window hide",
      "page opens",
    ]);
    expect(config.wmWants).toBe("show");
    expect(present(page())).toHaveProperty("src", PAGE);
    expect(textOf(body)).not.toContain(WARNING);
  });

  it("changes nothing after Cancel", async () => {
    await openWindow(false);
    await askForPage();
    await press("Cancel");

    expect(textOf(body)).not.toContain(WARNING);
    expect(page()).toBeUndefined();
    expect(events).toEqual([]);
    expect(config.builtinBrowser).toBe(false);
  });

  it("opens the page at once while the setting is on", async () => {
    await openWindow(true);
    await askForPage();

    expect(textOf(body)).not.toContain(WARNING);
    expect(present(page())).toHaveProperty("src", PAGE);
  });

  it("forgets the page when the window closes", async () => {
    await openWindow(false);
    await askForPage();
    config.wmWants = "hide";
    await nextTick();
    config.wmWants = "show";
    await nextTick();

    expect(textOf(body)).not.toContain(WARNING);
  });
});
