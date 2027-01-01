# The data of the built-in browser

**Purpose.** The built-in browser is a `<webview>` in the price check window, off by default (`builtinBrowser` of `PriceCheckWidget`). Its
pages share Electron's `session.defaultSession` with Kalandra's own page and with the proxy, which is how the searches use its sign-in
([ADR-0005](../adr/ADR-0005-proxy-hosts-and-trade-rate-limits.md)). When the user turns the setting off, main deletes what these pages stored.

## Files

| File | What it does |
| --- | --- |
| `app/main/src/built-in-browser-data.ts` | `BuiltInBrowserData.update(isOn)` gets the saved setting and deletes the data, `state` says whether some is left |
| `app/main/src/cookie-requests.ts` | `CookieRequests`: the open requests of the proxy with the session's cookies, and the pause for new ones |
| `app/ipc/built-in-browser.ts` | the message `MAIN->CLIENT::built-in-browser-data` |
| `app/renderer/src/web/price-check/built-in-browser/stored-data.ts` | `connectStoredData()`: what a page does with that message, and `isStoredDataLeft` |
| `app/renderer/src/web/price-check/BuiltInBrowserSetting.vue` | the setting, on the Price check page and in the guided setup |
| `browser-warning.ts` and `BrowserWarning.vue` beside `stored-data.ts` | `useBrowserWarning()`: the warning before a page opens while the setting is off, which turns the setting on |

## What is stored where

| Data | Place | When the setting goes off |
| --- | --- | --- |
| Cookies, storage, workers and cached files of every site in the built-in browser, also of the companies that Path of Exile signs in through | the default session | deleted |
| Cached item icons of `web.poecdn.com`, which the trade site shows too | the default session | deleted, and loaded again when needed |
| The storage of Kalandra's own page | the default session, at the origins in `ownOrigins` | kept |
| The cached price files | the default session, at `APP_ORIGINS` in `proxy.ts` | kept; other data of that site is deleted |
| The settings, uploads and the key of the Discord sign-in | files in `apt-data` | kept |

## How it works

1. `getConfigForHost()` sends the setting with each save and at the start of the overlay's page. **Cancel** sends nothing. A page that got
   no `config.json` sends null, which changes nothing, since its default is off.
2. While the setting is on, the file `apt-data/built-in-browser-on` exists. Off deletes the data only when it does, and then the file. So a
   setting that changed in the file, by an import or right before Kalandra closed counts too, and a failed deletion runs again at the next
   save or start. No page opens while the setting is off: the **Browser** button of an error shows the warning first, and accepting it turns
   the setting on, calls `pushHostConfig()` and saves the config file before the page opens. A dev run has the file
   `built-in-browser-on.dev`, because it has its own settings but the same session.
3. Main ends the process of each open page and closes it. Then `pauseFor()` waits up to 5 seconds for the open requests with cookies and
   ends the rest, which get a 502. New ones wait.
4. `clearData()` deletes everything but `ownOrigins` and `APP_ORIGINS`, a second call the rest at `APP_ORIGINS` but the cached files, and
   `flushStore()` writes the cookies to the disk.
5. `BrowserLink.forgetAppSignIn()` ends the app's sign-in, and the message makes each page forget it. The next search of the app then shows
   that it is not signed in, and the ones after it go through the [browser extension](extension.md#the-app) or without a sign-in.

A failure logs `error [BuiltInBrowser] Cannot delete the data of its pages: <message>`, and the page of the setting and the start message
of the overlay say it. No line has a cookie.

## Invariants

- **A request with the session's cookies is added to `CookieRequests`.** In Electron 44 its answer stored a cookie again after `clearData()`,
  also after `closeAllConnections()` and `destroy()`. Only `abort()` stopped that.
- **`close()` is not enough for a page.** In Electron 44 a page in a web view ran and stored cookies for 5 seconds and longer after main
  closed it, until `forcefullyCrashRenderer()`. When the page removes the element, its process ends by itself.
- **A new place where the app keeps data in the default session** goes into `ownOrigins` or `APP_ORIGINS`.
- After main closed its page, a `<webview>` opens no other one, so `BuiltInBrowser.vue` emits `close` and the price check window removes it.

## Tests

`built-in-browser-data.test.ts` and `cookie-requests.test.ts` in `app/main/specs/` use a stand-in for the session, and
`web-view-electron.test.ts` deletes the data of made-up pages in the real Electron. In the renderer, `stored-data.test.ts` covers the message
and the setting, `browser-warning.client.test.ts` the warning, and `autosave.test.ts` that Cancel sends nothing. On 2026-12-31 the server, the proxy and `BuiltInBrowserData` also ran in Electron
44 with made-up sites over HTTPS: a second start found no cookie on the disk, and the price file came from the cache. The real sites are part of
[host task 006](../host/tasks/006-trade-site-sign-in.md).
