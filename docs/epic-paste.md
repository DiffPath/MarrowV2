# Pasting into Epic

> Split out of the root `CLAUDE.md` so it is read on demand rather than loaded every
> session. The copy buttons, their shortcut chords, and `EpicPaste.ahk`.

The `.copyHeader` copy buttons are wired in **`MarrowReport.js`** (the section registry owns
what each copies): Copy Final → `spec`, Copy Comment → `dxCommentSection`, Copy PB Results →
`cbc` (Epic's Peripheral blood results field, not Clinical information), and Copy Microscopic → **everything unclaimed**, derived from the registry so a new
section is microscopic by default. Each copies whole visible containers as `text/html` +
`text/plain` via the async clipboard API, falling back to the old app's synthesized-copy-event
trick (which works from `file://`). A copy button's config entry may carry a
`shortcut` digit: Ctrl+Alt+Shift+<digit> clicks it. That chord is the seam
**`EpicPaste.ahk`** (AutoHotkey v2, repo root) drives — Ctrl+Alt+V in the template
sends each chord and holds each clipboard in memory; Ctrl+Alt+V again in Epic walks
Epic's own field keys (Alt+J enter result → Final, Alt+2 Comment, Alt+3 Clinical
cleared, Alt+4 Microscopic, Alt+8 PB results) and pastes. **Two presses on purpose:**
a script-driven switch back into the Citrix window misplaced the remote focus and
Alt+J opened the SmartPhrase editor, so the script never switches windows while
typing into Epic. **The shortcut digits are
Epic's Alt digits** (Final is 1), so keep them matched. The script finds the template by **window title** (`pageTitle`), so
renaming a page title means updating `TemplateTitles` in the script. `newMarrowBtn` clears the worksheet: confirm,
`marrowNewCase()`, then `location.reload()` — a fresh load is the canonical empty state, so
there is no clear-list to keep complete, and the `marrowNewCase()` call is what stops the
reload from restoring the autosave draft of the case just cleared. The old app's Epic HTML+RTF
"Method 5" path for the final-diagnosis bullet is deliberately not ported until that line
itself is rebuilt.
