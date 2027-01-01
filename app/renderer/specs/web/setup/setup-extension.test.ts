import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { present } from "@specs/present";
import { priceCheckWidgetMock, setupTests } from "@specs/vitest.setup";
import { AppConfig } from "@/web/Config";
import { init } from "@/web/i18n";
import SetupExtension from "@/web/setup/SetupExtension.vue";

beforeAll(() => {
  setupTests({ widgets: [priceCheckWidgetMock()] });
  vi.stubGlobal("document", { documentElement: { lang: "" } });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

it("links the extension for Chrome by its name in a release", async () => {
  const app = createSSRApp(SetupExtension, { config: AppConfig() });
  const html = await renderToString(app.use(await init("en")));

  const [, file] = present(/releases\/latest\/download\/([^"]+)"/.exec(html));
  expect(file).toBe("Kalandra-Extension-Chrome.zip");
  const workflow = fs.readFileSync(
    path.resolve(__dirname, "../../../../../.github/workflows/main.yml"),
    "utf8",
  );
  expect(workflow.replaceAll("\r", "")).toContain(` files/${file}\n`);
});
