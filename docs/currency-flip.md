---
title: Currency flip
---

A flip buys an item with one currency on the Currency Exchange and sells it for another, to end with more than you
started with. Press a hotkey while the exchange is open, and Kalandra reads the market ratio and works out the gain.

It works on Windows. It only reads the screen, once per key press. It never places an order, clicks or types in the game.

## Check an item

1. Open the Currency Exchange. Set **I Want** to the item and **I Have** to **Chaos Orb**, and press `F7`. This is what
   you pay for it.
2. Set **I Want** to another of the three, such as **Divine Orb**, and **I Have** to the item, and press `F7` again. This is what you
   get for it.

Any two of Chaos, Divine and Exalted Orbs work, in either order: you can buy Perfect Orbs of Augmentation with Exalted
Orbs and sell them for Chaos Orbs. Read the sale for a third currency too, and the panel compares both. The two directions of a pair have different ratios, so Kalandra never
uses the ratio of one for the other: read the direction that you want to trade in. The panel says which one is missing.

The panel beside the exchange lists each ratio that it read and what a Divine Orb and an Exalted Orb are worth in Chaos
Orbs. After the second ratio it also shows the best flip of the trades that you read, such as `+6.0% worth it`, with an example: what you spend,
how many you buy, what they sell for, and the gain. The other routes that you read are listed under it with their gain. The amounts are approximate and leave out the gold cost.

| Result | What it means |
| --- | --- |
| **worth it** | A gain of 3% or more. |
| **marginal** | A gain below 3%, which the gold cost and the spread usually take. |
| **no flip** | The trades that you read have no gain. |
| **check the ratios** | A gain of 50% or more, which is nearly always a wrong reading or an order that nobody fills. |

## What to know before you trade

- **The gold cost is not in the result.** The exchange shows it above **Place Order**.
- **The market ratio is no promise.** An order at that ratio can stay open, above all for an item that few players trade.
- **The last step is approximate** until you read it. To read it, set **I Want** to the currency you started with and **I Have** to
  the one you sold for, and press `F7`. Before that, Kalandra uses the opposite direction, or its price file, which is up to
  an hour old. The panel says which, after each rate.
- A ratio counts for 15 minutes. One marked **far from the usual price** is over three times off the price file: read it again.

Press `Esc` to close the panel, or press `F7` again after you closed the exchange. Clicks do not close it, so you can pick
another pair. It also closes when you enter another area, and 90 seconds after the last press. The ratios stay, so `F7`
brings them back.

## When it does not work

| Message | What to do |
| --- | --- |
| No pair found. | Pick both items, and move the mouse so that nothing covers their names. |
| No ratio of this item was read yet. | An earlier press could not read it. Pick the item with one of the three currencies and press the hotkey again. |
| Could not read the market ratio. | Move the mouse away from the ratio and press the hotkey again. |
| One of the two must be Chaos, Divine or Exalted Orbs. | Change one side to one of these. |
| Could not read the screen: | See [Stash prices](/stash-prices#show-the-prices), which reads the game the same way. |

Change or remove the hotkey as **Check a currency flip** on the [Price overlay](/settings#price-overlay) page.
