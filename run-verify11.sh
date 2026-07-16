#!/usr/bin/env bash
set -e
source "$HOME/.nvm/nvm.sh" --no-use
nvm use 22 >/dev/null
D=$(ls -dt /home/kujaku/.npm/_npx/*/node_modules/playwright | head -1 | xargs dirname | xargs dirname)
cp "/mnt/c/Users/kujak/AppData/Local/Temp/claude/--wsl-localhost-Ubuntu-home-kujaku-projects-innos-react/b974e784-e5af-41ed-b21c-32196f81575c/scratchpad/verify11.mjs" "$D/verify11.mjs"
rm -rf /tmp/shots11
mkdir -p /tmp/shots11
SHOT_DIR=/tmp/shots11 node "$D/verify11.mjs" > /tmp/verify11.log 2>&1 || true
cp /tmp/verify11.log "/mnt/c/Users/kujak/AppData/Local/Temp/claude/--wsl-localhost-Ubuntu-home-kujaku-projects-innos-react/b974e784-e5af-41ed-b21c-32196f81575c/scratchpad/verify11.log"
cp /tmp/shots11/*.png "/mnt/c/Users/kujak/AppData/Local/Temp/claude/--wsl-localhost-Ubuntu-home-kujaku-projects-innos-react/b974e784-e5af-41ed-b21c-32196f81575c/scratchpad/" 2>/dev/null || true
echo done
