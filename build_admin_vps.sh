#!/bin/bash
set -e
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use v22.23.1
cd ~/projects/innos_react
pnpm install --frozen-lockfile
VITE_API_BASE_URL=http://80.78.244.185:8000 pnpm --filter admin build
echo "---GREP CHECK---"
grep -ao 'http://80.78.244.185:8000' apps/admin/dist/assets/*.js | head -1
