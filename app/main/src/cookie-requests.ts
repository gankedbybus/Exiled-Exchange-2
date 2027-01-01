/** Keeps the requests that have the session's cookies out of the time in which main deletes those cookies. */

import type { ClientRequest } from "electron";

/** The part of Electron's `ClientRequest` that `CookieRequests` uses. */
export type OpenRequest = Pick<ClientRequest, "abort"> & {
  once: (
    event: "response" | "error" | "abort",
    listener: () => void,
  ) => unknown;
};

/** How long an open request has for its answer before main ends it. */
export const LONGEST_WAIT_MS = 5000;

/**
 * An answer stores its cookies when it arrives, also after main deleted them. In Electron 44, `clearData()`,
 * `closeAllConnections()` and `destroy()` let an open request go on, and only `abort()` ends it.
 */
export class CookieRequests {
  private readonly open = new Map<OpenRequest, Promise<void>>();
  private work: Promise<void> | null = null;

  /** What a new request waits for, or null while it can start at once. */
  get pause(): Promise<void> | null {
    return this.work;
  }

  /** Counts a request as open until its answer starts, which is after the session stored the answer's cookies. */
  add(request: OpenRequest): void {
    const ended = new Promise<void>((resolve) => {
      for (const event of ["response", "error", "abort"] as const) {
        request.once(event, () => {
          this.open.delete(request);
          resolve();
        });
      }
    });
    this.open.set(request, ended);
  }

  /** Runs `work` while no request has the cookies. */
  async pauseFor(work: () => Promise<void>): Promise<void> {
    const run = this.endOpen().then(work);
    const pause = run.catch(() => undefined); // The caller gets the error, and a request only waits
    this.work = pause;
    try {
      await run;
    } finally {
      this.work = null;
    }
  }

  private async endOpen(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, LONGEST_WAIT_MS);
    });
    await Promise.race([Promise.all(this.open.values()), timeout]);
    clearTimeout(timer);
    for (const request of [...this.open.keys()]) request.abort();
  }
}
