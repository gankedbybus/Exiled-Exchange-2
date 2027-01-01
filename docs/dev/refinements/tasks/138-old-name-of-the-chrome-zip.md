# A release still has the extension for Chrome under its old name

**Status:** open
**Area:** release
**Origin:** [docs/dev/runbooks/release.md](../../runbooks/release.md)
**Verified:** 2026-12-31

The extension for Chrome is `Kalandra-Extension-Chrome.zip` in a release. Versions 1.0.0 and 1.1.0 called it `Kalandra-Extension.zip`, and
their guided setup links `releases/latest/download/Kalandra-Extension.zip`, as an older version of the website can. So the `upload` job of
`.github/workflows/main.yml` also adds the same file under that name, with a label that says so. Every release then lists two equal files.

Done looks like: nothing links the old name anymore, which needs the website's link checked and few installed copies of 1.0.0 and 1.1.0
left, or the extension in Chrome's store. Then the copy in `Give the files their names in the release` and its argument in the upload go
away, with their lines in `tools/scripts/tests/test_workflows.py` and in the release runbook.

## History

- 2026-12-31: Filed when the file for Chrome got its new name.
