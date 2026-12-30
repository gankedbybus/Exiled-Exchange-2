---
title: Query is too complex
---

The trade site rejects a search that has too many filters. The price check window then shows this error:

![The Trade site request failed error box with the message Query is too complex, and the buttons Retry and Browser, without the newer Sign in button](/reference-images/complex.png)

The message comes from the trade site: `Query is too complex. Please reduce the amount of filters used. Logging in
will increase this limit.`

## Fix it

Use one of these three ways:

- **Sign in to the trade site.** A signed-in account has a higher limit. Click **Sign in** in the error box. It opens
  the same search on the trade site in the [built-in browser](/price-check#built-in-browser). Sign in there, as
  [Private leagues](/private-leagues) shows, then click **Retry**. Later searches use that sign-in too.
- **Use fewer filters.** Untick some filters, for example a total Elemental Resistance filter, and click **Search**
  again.
- **Open the search in your default browser.** Click **Browser** in the error box. If you are signed in to the trade
  site in that browser, the higher limit applies there. Kalandra's own searches do not use that sign-in.

After you change a filter, the window shows **Search** and **Trade** again. **Trade** opens your default browser too.
With **Enable builtin browser** on (Settings, **Price check** page), it opens the built-in browser instead,
and the arrow button to its right opens your default browser:

![The Trade button and the arrow button to its right](/reference-images/tradeButton.png)
