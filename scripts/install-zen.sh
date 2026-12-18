#!/bin/bash
# Install the patched extension into a Zen Browser profile (close Zen first).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
XPI_SRC="$SCRIPT_DIR/../dist/vtop-helper-firefox.xpi"
EXT_ID="vtop-helper@vit.local"
OLD_ID="viboot-enhanced@vitrendz.com"

ZEN_ROOT="${ZEN_ROOT:-$HOME/.var/app/app.zen_browser.zen/.zen}"
if [ -z "${ZEN_PROFILE:-}" ]; then
  ZEN_PROFILE="$(ls -d "$ZEN_ROOT"/*.Default* 2>/dev/null | head -n 1 || true)"
fi
if [ -z "${ZEN_PROFILE:-}" ] || [ ! -d "$ZEN_PROFILE" ]; then
  echo "Could not find a Zen profile. Run with ZEN_PROFILE=/path/to/profile $0" >&2
  exit 1
fi

echo "Using Zen profile: $ZEN_PROFILE"
mkdir -p "$ZEN_PROFILE/extensions"
# Remove the original ViBoot Enhanced so it cannot keep tripping the marks check
rm -f "$ZEN_PROFILE/extensions/${OLD_ID}.xpi"
cp "$XPI_SRC" "$ZEN_PROFILE/extensions/${EXT_ID}.xpi"

if ! grep -q "xpinstall.signatures.required" "$ZEN_PROFILE/prefs.js" 2>/dev/null; then
  echo 'user_pref("xpinstall.signatures.required", false);' >> "$ZEN_PROFILE/prefs.js"
fi

rm -f "$ZEN_PROFILE/extensions.json" \
      "$ZEN_PROFILE/extensions.json.lz4" \
      "$ZEN_PROFILE/addonStartup.json.lz4" \
      "$ZEN_PROFILE/extension-preferences.json"

echo "Done. Open Zen and allow the extension if prompted."
echo "If not prompted: about:addons > gear > Install Add-on From File > $XPI_SRC"
