import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Session } from "electron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuiltInBrowserData } from "../src/built-in-browser-data";
import { FakeServer } from "./fake-server";

const OWN_PAGE = "http://127.0.0.1:50123";
const TRADE_SITE = "https://www.pathofexile.com";
const SIGN_IN = "https://steamcommunity.com";
const WEBSITE = "https://kalandra.ashoal.com";

type Clear = NonNullable<Parameters<Session["clearData"]>[0]>;
type Entry = `${string} ${NonNullable<Clear["dataTypes"]>[number]}`;

const electron = vi.hoisted(() => ({
  userData: "",
  pages: [] as Array<{
    getType: () => string;
    forcefullyCrashRenderer: () => void;
    close: () => void;
  }>,
}));

vi.mock("electron", () => ({
  app: { getPath: () => electron.userData },
  webContents: { getAllWebContents: () => electron.pages },
}));

/** Stands in for Electron's session: keeps what each site stored, on the disk only after `flushStore()`. */
class FakeSession {
  entries = new Set<Entry>();
  onDisk = new Set<Entry>();
  failure: Error | null = null;
  whileDeleting: () => void = () => undefined;

  store(...entries: Entry[]) {
    for (const entry of entries) this.entries.add(entry);
    this.onDisk = new Set(this.entries);
  }

  clearData = async ({ origins, excludeOrigins = [], dataTypes }: Clear) => {
    await Promise.resolve();
    if (this.failure) throw this.failure;
    void Promise.resolve().then(this.whileDeleting);
    for (const entry of this.entries) {
      const [origin, type] = entry.split(" ");
      const isSite = origins?.includes(origin) ?? true;
      const isType = dataTypes?.some((name) => name === type) ?? true;
      if (isSite && isType && !excludeOrigins.includes(origin)) {
        this.entries.delete(entry);
      }
    }
  };

  cookies = {
    flushStore: async () => {
      await Promise.resolve();
      this.onDisk = new Set(this.entries);
    },
  };
}

const APPS_OWN: Entry[] = [
  `${OWN_PAGE} localStorage`,
  `${OWN_PAGE} indexedDB`,
  `${OWN_PAGE} cache`,
  `${OWN_PAGE} cookies`,
  `${WEBSITE} cache`,
];
const BROWSERS: Entry[] = [
  `${TRADE_SITE} cookies`,
  `${TRADE_SITE} localStorage`,
  `${TRADE_SITE} cache`,
  `${SIGN_IN} cookies`,
  `${SIGN_IN} indexedDB`,
  `${SIGN_IN} serviceWorkers`,
  `${WEBSITE} cookies`,
  `${WEBSITE} localStorage`,
];

let folder: string;
let session: FakeSession;
let server: FakeServer;
let lines: string[];
let signOuts: number;
/** Whether the requests with cookies are paused. */
let isPaused: boolean;

/** Starts Kalandra, with the data that the last run left. */
function start(): BuiltInBrowserData {
  server = new FakeServer();
  lines = [];
  signOuts = 0;
  const data = new BuiltInBrowserData(
    server,
    { write: (line) => lines.push(line) },
    { forgetAppSignIn: () => (signOuts += 1) },
    {
      pauseFor: async (work) => {
        isPaused = true;
        await work();
        isPaused = false;
      },
    },
    {
      clearData: async (options = {}) => {
        // A request with cookies in this time could store them again
        if (!isPaused) throw new Error("the requests go on");
        await session.clearData(options);
      },
      cookies: session.cookies,
    },
  );
  data.ownOrigins = [OWN_PAGE];
  return data;
}

/** Saves the setting with each of these values, one after another. */
async function save(
  data: BuiltInBrowserData,
  ...values: Array<boolean | null>
) {
  for (const isOn of values) data.update(isOn);
  await data.done();
}

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "kalandra-browser-data-"));
  electron.userData = folder;
  electron.pages = [];
  isPaused = false;
  session = new FakeSession();
  session.store(...APPS_OWN, ...BROWSERS);
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(folder, { recursive: true, force: true });
});

describe("the data of the built-in browser", () => {
  it("goes when the user turns the browser off, and the app's own stays, also on the disk", async () => {
    const data = start();
    await save(data, true);
    expect([...session.entries]).toEqual([...APPS_OWN, ...BROWSERS]);

    await save(data, false);
    expect([...session.entries]).toEqual(APPS_OWN);
    expect([...session.onDisk]).toEqual(APPS_OWN);
    expect(signOuts).toBe(1);
    expect(server.sent).toEqual([
      {
        name: "MAIN->CLIENT::built-in-browser-data",
        payload: { isLeft: false },
      },
    ]);
    expect(lines).toEqual([
      "info [BuiltInBrowser] Deleted the data of its pages",
    ]);
  });

  it("goes once, so a later save of other settings keeps what the Browser button of an error stored since", async () => {
    const data = start();
    await save(data, true, false);
    session.store(`${TRADE_SITE} cookies`);
    await save(data, false, false);
    await save(start(), false);

    expect(session.entries).toContain(`${TRADE_SITE} cookies`);
  });

  it("stays for a user whose browser was off all the time", async () => {
    await save(start(), false);
    expect([...session.entries]).toEqual([...APPS_OWN, ...BROWSERS]);
    expect(server.sent).toEqual([]);
  });

  it("goes at the next start when the setting changed in the file, or Kalandra closed before", async () => {
    await save(start(), true);
    const next = start();
    await save(next, false);

    expect([...session.entries]).toEqual(APPS_OWN);
  });

  it("stays when a page could not read the saved settings", async () => {
    await save(start(), true);
    const next = start();
    await save(next, null);
    expect(session.entries).toContain(`${TRADE_SITE} cookies`);

    await save(next, true, null);
    expect(session.entries).toContain(`${TRADE_SITE} cookies`);
  });

  it("stays when a dev run starts, which has its own settings and the same session", async () => {
    await save(start(), true);
    vi.stubEnv("VITE_DEV_SERVER_URL", "http://localhost:5173");
    await save(start(), false);
    expect(session.entries).toContain(`${TRADE_SITE} cookies`);

    vi.unstubAllEnvs();
    await save(start(), false);
    expect([...session.entries]).toEqual(APPS_OWN);
  });

  it("goes again after the user turned the browser on once more", async () => {
    const data = start();
    await save(data, true, false, true);
    session.store(...BROWSERS);
    await save(start(), false);

    expect([...session.entries]).toEqual(APPS_OWN);
  });

  it("does not come back from an open page, and no other window closes", async () => {
    const open = new Set(["window", "webview 1", "webview 2"]);
    const running = new Set(open);
    electron.pages = [...open].map((name) => ({
      getType: () => name.split(" ")[0],
      forcefullyCrashRenderer: () => running.delete(name),
      close: () => open.delete(name),
    }));
    // A page that runs stores its cookies again at any time, as one did in Electron after close()
    session.whileDeleting = () => {
      if (running.size > 1) session.store(`${TRADE_SITE} cookies`);
    };
    await save(start(), true, false);

    expect([...session.entries]).toEqual(APPS_OWN);
    expect([...open]).toEqual(["window"]);
    expect([...running]).toEqual(["window"]);
  });
});

describe("a failure to delete it", () => {
  const FAILED = {
    name: "MAIN->CLIENT::built-in-browser-data",
    payload: { isLeft: true },
  };

  it("is logged and told to the pages once, and the next save tries again", async () => {
    const data = start();
    expect(data.state).toEqual({ isLeft: false });
    session.failure = new Error("Failed to clear cookies");
    await save(data, true, false, false);

    expect(server.sent).toEqual([FAILED]);
    expect(data.state).toEqual({ isLeft: true });
    expect(signOuts).toBe(0);
    expect(new Set(lines)).toEqual(
      new Set([
        "error [BuiltInBrowser] Cannot delete the data of its pages: Failed to clear cookies",
      ]),
    );

    session.failure = null;
    await save(data, false);
    expect([...session.entries]).toEqual(APPS_OWN);
    expect(data.state).toEqual({ isLeft: false });
    expect(signOuts).toBe(1);
  });

  it("makes the next start try again", async () => {
    session.failure = new Error("Failed to clear cookies");
    await save(start(), true, false);
    session.failure = null;
    await save(start(), false);

    expect([...session.entries]).toEqual(APPS_OWN);
  });

  it("deletes nothing before the address of Kalandra's own page is known", async () => {
    const data = start();
    data.ownOrigins = [];
    await save(data, true, false);

    expect([...session.entries]).toEqual([...APPS_OWN, ...BROWSERS]);
    expect(server.sent).toEqual([FAILED]);
  });

  it("does not come from a folder that cannot keep the marker, and the log names that", async () => {
    // A file in place of the folder, so main can neither write nor look for the marker in it
    fs.writeFileSync(path.join(folder, "apt-data"), "");
    await save(start(), true, false);

    expect([...session.entries]).toEqual(APPS_OWN);
    expect(lines[0]).toMatch(
      /^error \[BuiltInBrowser\] Cannot remember that it is on: /,
    );
  });
});
