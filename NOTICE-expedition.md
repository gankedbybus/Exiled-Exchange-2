# Expedition price check and rune detection: provenance

The Expedition price check widget (`renderer/src/web/expedition-check/`), the
Windows OCR bridge and the OpenCV-based rune detector (`main/src/vision/`) were
ported from
[Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker),
itself a fork of this project, at commit `059e4f4`. The port is MIT-licensed like the
rest of the repository.

Differences from that fork:

- Only the expedition feature set was ported. Its quest tracker, release tooling and
  documentation set were left out.
- Heist gem OCR (Tesseract) is removed, as in that fork; rune detection uses the
  vendored official `opencv.js` (`main/vendor/opencv/`, Apache-2.0).
- Third-party screenshot fixtures were not ported, so the replay tests that need them
  are absent. The unit specs that don't need images were kept.
