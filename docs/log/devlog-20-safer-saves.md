# Devlog 20 — Safer saves

*Build: `html5-dev` from `main` (3f2fc8a), 3 Dec 2026 (itch run 47067289758). Covers: everything since devlog 19 (6e15782). Posted: https://veniceissinking.itch.io/elves-vs-orcs/devlog/1827647*

A small patch: this one is about keeping your progress safe, plus one visual fix.

## What's new
- **Saves that can't be broken by one bad field.** A save missing part of its data used to stop the game from starting at all. It now loads, with the missing parts filled in fresh.
- **Saves are checked when they load.** Every rank, level, tier, path, item and achievement in a save is checked against the game's own tables, and anything out of range is set back to a value the game allows.
- **You're told when the game isn't saving.** If your stored save can't be read, a banner under the top bar now says so and offers Export, Import and Wipe. Before, the game quietly stopped saving with no warning. Your old save is still kept safe in a backup.
- **Import is honest.** If the browser refuses to store an imported save, the game now says the import failed and keeps your current game, instead of saying it worked.
- **Wipe really starts fresh.** Wiping your save now also clears the old game's run logs.
- **Fixes.**
  - Pulling back from the wall now keeps the "You leave the wall standing" title after you reload or import, instead of saying the wall fell.
  - Fire Arrows only draws the arrows that actually burn (1 in 4) as alight, instead of every arrow.

## What to test
- Export your save, reload the page and import it again: does everything come back as it was?
- Pull back from the wall, then reload: does the overlay still say you left the wall standing?
- With Fire Arrows owned, do only some arrows show flames?

## Feedback
Leave a comment below. Tell me if any save didn't load the way you expected.
