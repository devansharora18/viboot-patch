# ViBoot Patch — VTOP Helper

Patched builds of [ViBoot](https://chromewebstore.google.com/detail/viboot/mhbflefepokengbccinkmfhokjkphbol) that keep VTOP's Marks page working and re-enable browser inspection.

VTOP's Marks View page now watches `#fixedTableContainer` with a tamper check. If anything mutates that container (ViBoot appends "Total" and "FAT passing marks" rows there), VTOP hides the marks and shows:

> Unauthorized browser extension detected. Please disable it and reload the page to view your marks.

This patch fixes that without touching the watched container.

## What's changed

1. **Marks enhancer never mutates `#fixedTableContainer`**
   - Clones the original container read-only (`cloneNode(true)`).
   - Adds the total / lost-weightage / FAT pass-fail rows to the clone.
   - Inserts the clone above the original and hides the original using an injected CSS rule only.
   - Rebuilds automatically when VTOP reloads marks (semester change, AJAX update), ignoring its own clone.
   - **Scoped to Marks View only**: requires the Marks table header (`Mark Title` + `Weightage %`/`Scored Mark`), so other VTOP pages that also use `#fixedTableContainer` (Exam Schedule, Attendance, etc.) are left completely untouched.
2. **Renamed extension identity** (to rule out name/ID detection)
   - Chrome: name `VTOP Helper`, `key` removed (new unpacked extension ID), unused `web_accessible_resources` removed.
   - Firefox/Zen: name `VTOP Helper`, Gecko ID `vtop-helper@vit.local`, injected classes/IDs/console prefixes renamed (`viboot-*` → `vtop-helper-*`).
3. **Inspect / DevTools unblocked + DevTools-detection bypassed** (`js/unlock.js`, `document_start`, `MAIN` world)
   - Stops VTOP's handlers from seeing `contextmenu`, right-click `mousedown`, and selection/copy/drag blockers, while keeping native browser behavior.
   - Passes through `F12`, `Ctrl+Shift+I/J/C/K`, `Ctrl+U`, `Ctrl+S` without calling `preventDefault`, so DevTools / view-source / save work.
   - Spoofs `outerWidth`/`outerHeight` and `screen.width/height/availWidth/availHeight` to match the viewport, defeating `outerWidth - innerWidth > threshold` checks while DevTools is docked.
   - Clamps per-call `performance.now()` deltas so `debugger` / console-print timing checks never see the pause caused by open DevTools.
   - Filters console bait objects (Dates/Functions/RegExps/Elements with own getters or overridden `toString`) before they reach the real console, and blocks `window.devtoolsFormatters` hijacking.

## Install

### Chrome / Brave / Edge (unpacked)
1. Open `chrome://extensions` and **disable or remove the original ViBoot** first.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repo's `chrome/` folder (or unzip `dist/vtop-helper-chrome.zip`).

> Note: Google Calendar sync in the Chrome build will not work because the OAuth client ID is bound to the original ViBoot extension ID. Everything else works.

### Firefox / Zen
Close the browser first, then:

```bash
./scripts/install-zen.sh
```

The script auto-detects the Zen profile under the Flatpak path (override with `ZEN_PROFILE=/path/to/profile` or `ZEN_ROOT=...`), removes the old ViBoot Enhanced XPI, and installs `dist/vtop-helper-firefox.xpi` as `vtop-helper@vit.local`. You can also install `dist/vtop-helper-firefox.xpi` manually via `about:addons` → gear → **Install Add-on From File**.

## Layout

```
chrome/    Unpacked Chrome MV3 extension (load unpacked)
firefox/   Firefox/Zen MV3 extension source
dist/      Packaged zips (chrome zip, firefox xpi)
scripts/   Zen install helper
```

## Credits / disclaimer

Unofficial student project, not affiliated with VIT or ViBoot. Based on ViBoot by ViTrendz and ViBoot Enhanced by Arsh Saxena / Aishik Tokdar. Use at your own risk; VTOP can change its checks at any time.
