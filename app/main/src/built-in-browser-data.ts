/** Deletes what the pages of the built-in browser stored, once the user turned that browser off. */

import fs from "fs/promises";
import path from "path";
import { app, type Session, webContents } from "electron";
import type { IpcEventPayload } from "../../ipc/types";
import type { BrowserLink } from "./browser-link";
import type { CookieRequests } from "./cookie-requests";
import { logText } from "./payload-checks";
import { APP_ORIGINS } from "./proxy";
import type { Logger } from "./RemoteLogger";
import type { ServerEvents } from "./server";

/** What a page stores beside the cached files. */
const STORED = [
  "backgroundFetch",
  "cookies",
  "fileSystems",
  "indexedDB",
  "localStorage",
  "serviceWorkers",
  "webSQL",
] as const;

/**
 * The file that exists from when the browser is on until its data is deleted, also when Kalandra closes in between. A dev
 * run has its own, since it has its own settings.
 */
function markerFile(): string {
  const name = process.env.VITE_DEV_SERVER_URL
    ? "built-in-browser-on.dev"
    : "built-in-browser-on";
  return path.join(app.getPath("userData"), "apt-data", name);
}

/** The part of Electron's `Session` that `BuiltInBrowserData` uses. */
type SharedSession = Pick<Session, "clearData"> & {
  cookies: Pick<Session["cookies"], "flushStore">;
};

/** The data of the built-in browser, which shares its session with Kalandra's own page and requests. */
export class BuiltInBrowserData {
  /** The origins of Kalandra's own page, once the server listens. Their data stays. */
  ownOrigins: string[] = [];
  /** Whether the browser was on since its data was last deleted. Null before main looked for the file. */
  private wasOn: boolean | null = null;
  private isLeft = false;
  private work = Promise.resolve();

  constructor(
    private readonly server: Pick<ServerEvents, "sendEventTo">,
    private readonly logger: Pick<Logger, "write">,
    private readonly link: Pick<BrowserLink, "forgetAppSignIn">,
    private readonly requests: Pick<CookieRequests, "pauseFor">,
    private readonly session: SharedSession,
    private readonly marker = markerFile(),
  ) {}

  get state(): IpcEventPayload<"MAIN->CLIENT::built-in-browser-data"> {
    return { isLeft: this.isLeft };
  }

  /** Takes the saved setting, or null from a page that could not read it. Off deletes the data if the browser was on. */
  update(isOn: boolean | null): void {
    if (isOn === null) return;
    this.work = this.work.then(async () => {
      await (isOn ? this.noteOn() : this.noteOff());
    });
  }

  /** Resolves when the last `update()` took effect. */
  async done(): Promise<void> {
    await this.work;
  }

  private async noteOn(): Promise<void> {
    if (this.wasOn) return;
    this.wasOn = true;
    try {
      await fs.mkdir(path.dirname(this.marker), { recursive: true });
      await fs.writeFile(this.marker, "");
    } catch (error) {
      this.report("remember that it is on", error);
    }
  }

  private async noteOff(): Promise<void> {
    this.wasOn ??= await this.hasMarker();
    if (!this.wasOn) return;
    try {
      this.endPages();
      await this.requests.pauseFor(async () => {
        await this.deleteData();
      });
    } catch (error) {
      this.report("delete the data of its pages", error);
      // The next saved setting or start tries again, and tells the pages only about a success
      if (!this.isLeft) this.publish(true);
      return;
    }
    this.wasOn = false;
    this.logger.write("info [BuiltInBrowser] Deleted the data of its pages");
    this.link.forgetAppSignIn();
    this.publish(false);
    try {
      await fs.rm(this.marker, { force: true });
    } catch (error) {
      this.report("remember that its data is deleted", error);
    }
  }

  private async hasMarker(): Promise<boolean> {
    try {
      await fs.access(this.marker);
      return true;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code !== "ENOENT";
    }
  }

  /** Ends the open pages. In Electron 44, a page in a web view still ran and stored cookies 5 seconds after `close()`. */
  private endPages(): void {
    for (const page of webContents.getAllWebContents()) {
      if (page.getType() !== "webview") continue;
      page.forcefullyCrashRenderer();
      page.close();
    }
  }

  private async deleteData(): Promise<void> {
    if (this.ownOrigins.length === 0) {
      throw new Error("the address of Kalandra's own page is not known");
    }
    await this.session.clearData({
      excludeOrigins: [...this.ownOrigins, ...APP_ORIGINS],
    });
    // The cached files of these sites are the app's, and anything else there is from the browser
    await this.session.clearData({
      origins: APP_ORIGINS,
      dataTypes: [...STORED],
    });
    // Chromium writes changed cookies to the disk up to 30 seconds later
    await this.session.cookies.flushStore();
  }

  private publish(isLeft: boolean): void {
    this.isLeft = isLeft;
    this.server.sendEventTo("broadcast", {
      name: "MAIN->CLIENT::built-in-browser-data",
      payload: this.state,
    });
  }

  private report(what: string, error: unknown): void {
    const reason = logText((error as Error).message, 300);
    this.logger.write(`error [BuiltInBrowser] Cannot ${what}: ${reason}`);
  }
}
