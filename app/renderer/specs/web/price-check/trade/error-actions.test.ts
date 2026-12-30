import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSSRApp, type ComponentPublicInstance } from "vue";
import { renderToString } from "vue/server-renderer";
import { priceCheckWidgetMock, setupTests } from "@specs/vitest.setup";
import { createTestCreateOptions, createTestItem } from "@specs/helper";
import { init } from "@/web/i18n";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import ErrorActions from "@/web/price-check/trade/ErrorActions.vue";
import { exchangePage, searchPage } from "@/web/price-check/trade/trade-page";

type ErrorActionsInstance = InstanceType<typeof ErrorActions>;

function testPages() {
  const item = createTestItem();
  const tagged = { ...item, info: { ...item.info, tradeTag: "test-tag" } };
  const filters = createFilters(tagged, {
    ...createTestCreateOptions(),
    exact: true,
  });
  return {
    search: searchPage(filters, [], tagged),
    exchange: exchangePage(filters, tagged, ["divine"]),
  };
}

describe("the buttons of a failed search", () => {
  let builtIn: string[];
  let defaultBrowser: string[];

  beforeEach(() => {
    builtIn = [];
    defaultBrowser = [];
    vi.stubGlobal("document", { documentElement: { lang: "" } });
    vi.stubGlobal("window", {
      open: (url: string) => {
        defaultBrowser.push(url);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function render(kind: "search" | "exchange", builtinBrowser: boolean) {
    setupTests({ widgets: [priceCheckWidgetMock({ builtinBrowser })] });
    const page = testPages()[kind];
    let actions: ErrorActionsInstance | undefined;
    // Vitest's node environment compiles .vue files for server rendering, so only renderToString runs them
    const app = createSSRApp(ErrorActions, { getPage: () => page });
    app.use(await init("en"));
    app.provide("builtin-browser", (url: string) => {
      builtIn.push(url);
    });
    app.mixin({
      created(this: ComponentPublicInstance) {
        if ("signIn" in this) actions = this as ErrorActionsInstance;
      },
    });
    const html = await renderToString(app);
    if (!actions) throw new Error("The app rendered no ErrorActions");
    return { actions, html };
  }

  const CASES = [
    ["search", false],
    ["search", true],
    ["exchange", false],
    ["exchange", true],
  ] as const;

  it.each(CASES)(
    "open a failed %s in the default browser with Enable builtin browser %s",
    async (kind, builtinBrowser) => {
      const { actions } = await render(kind, builtinBrowser);

      await actions.openBrowser();

      expect(builtIn).toEqual([]);
      expect(defaultBrowser).toHaveLength(1);
      expect(defaultBrowser[0]).toContain(
        `https://pathofexile2.com/trade/${kind}/poe2/Standard/`,
      );
    },
  );

  it.each(CASES)(
    "open a failed %s in the built-in browser to sign in, with Enable builtin browser %s",
    async (kind, builtinBrowser) => {
      const { actions } = await render(kind, builtinBrowser);

      actions.signIn();

      expect(defaultBrowser).toEqual([]);
      expect(builtIn).toHaveLength(1);
      expect(builtIn[0]).toContain(
        `https://www.pathofexile.com/trade2/${kind}/poe2/Standard?q=`,
      );
    },
  );

  it("have the names that the hint and the docs use", async () => {
    const { html } = await render("search", false);

    expect(
      [...html.matchAll(/<button[^>]*>([^<]*)</g)].map((m) => m[1]),
    ).toEqual(["Retry", "Sign in", "Browser"]);
  });
});
