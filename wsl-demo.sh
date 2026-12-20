#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then source "$HOME/.nvm/nvm.sh"; fi
if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 && process.platform === "linux" ? 0 : 1)'; then
  echo 'Install Node 22 or 24 and npm inside Ubuntu first.'; exit 1
fi
if ! command -v pg_config >/dev/null || ! test -x "$(pg_config --bindir)/initdb" || ! python3 -c 'import yaml'; then
  echo 'In Ubuntu run: sudo apt update && sudo apt install postgresql postgresql-client libpq-dev curl openssl python3-yaml tar'; exit 1
fi
# Never create credentials on a Windows mount.
dest=$(mktemp -d "$HOME/landledger-v19.XXXXXX")
echo "Fresh isolated demo in $dest"
tar --exclude=.git --exclude=node_modules --exclude=run.\* --exclude=.env --exclude=uploads --exclude=ledger.json --exclude=./fabric/two-org/bin --exclude=./fabric/two-org/config --exclude=./fabric/two-org/builders -cf - . | tar -xf - -C "$dest"
cd "$dest"
bash fabric/two-org/install.sh
echo 'Open http://127.0.0.1:5173 when Vite is ready. Ctrl+C stops the lab.'
bash fabric/two-org/run.sh --pg-demo
