# ADR-0017: The flip check reads the Currency Exchange and never trades

**Status:** Accepted (2026-12-27)

## Context

This copy of Kalandra checks flips on the Currency Exchange. The ratios of the exchange are only on the screen: the price file has
one hourly price per item, which cannot show that two pairs of the same item differ. The game's rules allow one reading of the
screen per key press ([ADR-0013](ADR-0013-game-capture.md)), and forbid a program that plays for the user.

This copy also merges each release of Kalandra, whose saved configs have a version number.

## Decision

**1. A second hotkey, with the same limits.** `screenReading.flipKey`, F7 by default, allows one capture per press through the same
`GameCapture.allowOnce()`. Reason: with one hotkey, each reading of a stash tab in town would first wait for the text recognition.

**2. It reads, and the user trades.** Nothing fills in an amount, picks an item or places an order. Reason: an input that the user
did not make breaks the game's rules on automation, and can end the user's account.

**3. The upper half of the window goes to the text recognition.** The place of the exchange is found by its two item names. The
text recognition is the one of Windows, in a process that main starts, so no picture leaves the computer.

**4. The page reads the ratio itself, and an unsure number gives no result.** It compares the shapes with the digits of the game's
font, since the text recognition of Windows leaves out decimal points. A ratio that is not two plain amounts is not used, and one far from the price file is marked.
Reason: one lost digit turns a loss into a large gain.

**5. The setting has no config version.** `addFlipKey()` runs after the last step of `upgradeConfig()` and adds the field only
where it is missing. Reason: a step here would take the number of Kalandra's next one, and a user's config would then
skip that step after a merge. This holds for each setting that only this copy has.

## Consequences

- The user presses the hotkey once per pair, so a check takes two presses, and three with the current rate between the currencies.
- The distances in the window were measured on one capture of 1440 lines, on 2026-12-27.

## Alternatives rejected

- **Placing the orders for the user.** Decision 2.
- **Reading the ratios on a timer while the exchange is open.** That reads the screen without a key press.

## Related

- [Currency flip module](../modules/currency-flip.md) and [ADR-0003](ADR-0003-config-survives-updates.md).
