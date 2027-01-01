# An item hotkey on controller buttons that the game uses copies nothing

**Status:** open
**Area:** main
**Origin:** [docs/dev/modules/renderer-controller.md](../../modules/renderer-controller.md)
**Verified:** 2026-12-27

`handleControllerPress()` in `app/main/src/shortcuts/Shortcuts.ts` runs a `copy-item` action while the buttons are still
down and the game has the focus. The game reacts to the buttons too: at L2 it opens its chat, does not copy the item, and
main logs `warn [ClipboardPoller] No item text found.` Nothing shows on the screen. The overlay key works with the same
buttons, since it only takes the focus from the game. Every action of that type is affected, such as Item info and the
wiki. On the keyboard this does not happen, since Windows does not give the game the keys of a registered hotkey.

Tried and taken back on 2026-12-27: the overlay took the focus at the press and gave it back at the release, and the copy
came 100 ms later. In the game with L2 + R2 it worked only some of the time. The game probably reacts to the
first button before the second one is down, when no press is detected yet.

Kalandra also gives no help to find the cause: **Record all key presses** writes no controller buttons and no action that
they start to the log.

Done looks like: a way that works at each press in the game, tried there by the maintainer, or a decision that the settings
name the buttons to avoid. In both cases the log of all presses names the controller buttons that are down.

## History

- 2026-12-27: Found by the maintainer with L2 + R2 for the price check. Left for later after the first fix did not work
  at each press.
