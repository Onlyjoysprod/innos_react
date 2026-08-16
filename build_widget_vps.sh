#!/bin/bash
set -e
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use v22.23.1
cd ~/projects/innos_react
VITE_API_BASE_URL=http://80.78.244.185:8000 pnpm --filter widget build
echo "---GREP CHECK---"
grep -ao 'http://80.78.244.185:8000' apps/widget/dist/assets/*.js | head -1
