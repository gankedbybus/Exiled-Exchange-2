import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  makeConfigReactive,
  priceCheckWidgetMock,
  setupTests,
} from "@specs/vitest.setup";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import { init } from "@/web/i18n";
import { connectStoredData } from "@/web/price-check/built-in-browser/stored-data";
import BuiltInBrowserSetting from "@/web/price-check/BuiltInBrowserSetting.vue";
import { checkSignIn } from "@/web/setup/check-sign-in";
import { useSiteSignIn } from "@/web/setup/site-sign-in";

vi.mock("@/web/setup/check-sign-in", () => ({ checkSignIn: vi.fn() }));

const WARNING = "steal my POESESSID";
const LEFT = "The data of the built-in browser could not be deleted.";

let plugin: Awaited<ReturnType<typeof init>>;
/** Sends what main did with the data to the page. */
let send: (payload: { isLeft: boolean }) => void;

beforeAll(async () => {
  setupTests();
  vi.stubGlobal("document", { documentElement: { lang: "" } });
  plugin = await init("en");
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.mocked(Host.onEvent).mockImplementation((name, listener) => {
    if (name === "MAIN->CLIENT::built-in-browser-data") {
      send = listener as typeof send;
    }
    return new AbortController();
  });
  connectStoredData();
});

/** Returns the HTML of the setting, with the browser on or off. */
async function render(builtinBrowser: boolean) {
  setupTests({ widgets: [priceCheckWidgetMock({ builtinBrowser })] });
  const app = createSSRApp(BuiltInBrowserSetting, { config: AppConfig() });
  return await renderToString(app.use(plugin));
}

describe("the setting of the built-in browser", () => {
  it("says that main could not delete the data, only while the browser is off", async () => {
    expect(await render(false)).not.toContain(LEFT);
    send({ isLeft: true });
    expect(await render(false)).toContain(LEFT);
    const on = await render(true);
    expect(on).toContain(WARNING);
    expect(on).not.toContain(LEFT);
  });

  it("says nothing once main deleted it", async () => {
    send({ isLeft: true });
    send({ isLeft: false });
    const off = await render(false);
    expect(off).not.toContain(LEFT);
    expect(off).not.toContain(WARNING);
  });
});

it("ends the sign-in that a check found on a site that main says nothing about", async () => {
  setupTests({ newTradeSite: true });
  makeConfigReactive();
  vi.mocked(checkSignIn).mockResolvedValue(true);
  const signIn = useSiteSignIn();
  await signIn.check("Standard");
  send({ isLeft: true });
  expect(signIn.link().isAppSignedIn).toBe(true);

  const checked = signIn.check("Standard");
  send({ isLeft: false });
  await checked;
  expect(signIn.link().isAppSignedIn).toBe(false);
});
