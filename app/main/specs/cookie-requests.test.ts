import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  CookieRequests,
  LONGEST_WAIT_MS,
  type OpenRequest,
} from "../src/cookie-requests";

/** Stands in for the trade site and the cookies of the session: an answer stores one, unless the request ended before. */
class FakeRequest extends EventEmitter implements OpenRequest {
  static cookies: string[] = [];
  private isAborted = false;

  answer(cookie: string) {
    if (this.isAborted) return;
    FakeRequest.cookies.push(cookie);
    this.emit("response");
  }

  abort() {
    this.isAborted = true;
    this.emit("abort");
  }
}

let requests: CookieRequests;

/** Opens a request. */
function open(): FakeRequest {
  const request = new FakeRequest();
  requests.add(request);
  return request;
}

/** Deletes the cookies while no request has them. */
async function deleteCookies(): Promise<void> {
  await requests.pauseFor(async () => {
    FakeRequest.cookies = [];
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  requests = new CookieRequests();
  FakeRequest.cookies = ["old"];
});

afterEach(() => {
  vi.useRealTimers();
});

it("deletes the cookies at once without an open request", async () => {
  await deleteCookies();
  expect(FakeRequest.cookies).toEqual([]);
  expect(requests.pause).toBeNull();
});

it("waits for the answer of each open request, which stores its cookies first", async () => {
  const [first, second, failed] = [open(), open(), open()];
  const deleted = deleteCookies();
  first.answer("first");
  failed.emit("error");
  await vi.advanceTimersByTimeAsync(LONGEST_WAIT_MS - 1);
  expect(FakeRequest.cookies).toEqual(["old", "first"]);

  second.answer("second");
  await deleted;
  expect(FakeRequest.cookies).toEqual([]);
});

it("ends a request that gets no answer in time, so a later one stores nothing", async () => {
  const [slow, answered] = [open(), open()];
  answered.answer("before");
  const deleted = deleteCookies();
  await vi.advanceTimersByTimeAsync(LONGEST_WAIT_MS);
  await deleted;

  slow.answer("late");
  expect(FakeRequest.cookies).toEqual([]);
});

it("lets a new request wait until the cookies are deleted, also when that fails", async () => {
  const slow = open();
  const failed = requests.pauseFor(async () => {
    await Promise.reject(new Error("the disk is full"));
  });
  const { pause } = requests;
  let isAllowed = false;
  void pause?.then(() => (isAllowed = true));
  await vi.advanceTimersByTimeAsync(1);
  expect(isAllowed).toBe(false);

  slow.answer("slow");
  await expect(failed).rejects.toThrow("the disk is full");
  await pause;
  expect(isAllowed).toBe(true);
  expect(requests.pause).toBeNull();
});
