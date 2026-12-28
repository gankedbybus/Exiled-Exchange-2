# Currency flip: checking a flip on the Currency Exchange

**Purpose.** A press of `screenReading.flipKey` reads the pair and the market ratio of the open Currency Exchange, and the
overlay shows the flips of the item, the best one in full ([user page](../../currency-flip.md)). Reasons:
[ADR-0017](../adr/ADR-0017-currency-flip.md).

## Public contract

- `flipKey` is the hotkey, or null, which turns the check off. It needs no other setting. While it is set,
  `HostConfig.expeditionPrices` is true, since `GameCapture` and `TextReader` in main serve this check too.
- Main broadcasts `widget-action` with the target `read-exchange`, after `readsGameWindow()` and `allowOnce()` let the
  press through. `useScreenReader()` passes it to `useCurrencyFlip().press()`, and hides the panel on a new area.
- `reading-shown` is sent while the panel shows, with no close at a click or the wheel, so `ReadingInput` in main closes it at `Esc`.
  A press of the hotkey that finds no exchange closes it too, and shows the reason when the panel was not open.
- `useCurrencyFlip()` returns `isShown`, `item`, `rates`, `baseRates`, `flips`, `problem`, `place`, `press()` and `hide()`.
  `OverlayWindow.vue` draws `FlipPanel.vue` while `isShown` is true, and counts it in `render-state`.

## The page (`renderer/src/web/currency-flip/`)

- `exchange-reader.ts`: `readExchange()` sends the upper half of one frame to the text recognition. `findPair()` looks for two
  item names side by side, 665/1440 of the window height apart, so it needs no fixed place and no text of one language. It goes by the
  `words` of each line, since Windows joins the name of an NPC behind the exchange with the item's name, and leaves out the tier
  `III` of the icon. When only one name is an item, `rereadPair()` sends the other name's box alone, from the same frame. The
  ratio is at a fixed place from the names.
- `ratio-digits.ts`: `readRatioText()` compares each shape of the ratio with the digits of Fontin SmallCaps, the font of the game.
  The text recognition of Windows is not used for it: on 2026-12-27 it found nothing in `1 : 2` and read `1 : 2.33` as `1 : 233`.
- `parseRatio()` returns null for anything but two amounts. A digit is never guessed.
- `flip-math.ts`: `findFlips()` buys the item with one of Chaos, Divine and Exalted Orbs and sells it for another. Each of these two trades
  needs the ratio of its own direction, since the opposite direction has another one. `baseRate()` turns the second currency back into
  the first, with its own ratio, else the opposite one, else the price file's, and says which. `nextTrade()` names the
  trade to read next. `flipResult()` has the limits of 3% and 50%.
  `exampleStake()` gives the amount that the panel shows a flip with.
- `use-currency-flip.ts` keeps each ratio for 15 minutes and drops all of them when the league changes. `isFarOff` marks a
  ratio more than three times off the price file.

## Invariants

- One key press reads one frame, with at most two calls of the text recognition. No frame is stored or logged, and nothing is sent to the game or to a trade site.
- The chat is in the lower half of the window, which is not read.

**Dependencies.** The `GameFrame`, `readText()` and the item names of [expedition-prices.md](expedition-prices.md), and
`usePoeninja()`.

**Tests.** `renderer/specs/web/currency-flip/`: `exchange.ts` draws a capture of the exchange at 1440 lines, by a user of this
copy, into a game window, with the lines that Windows read in it. `ratios-<height>.png` has ratios drawn in Fontin
at the size of three game windows. No test runs the text recognition itself.
