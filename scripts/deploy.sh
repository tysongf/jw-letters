#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_HOST="${DEPLOY_HOST:-opc@132.226.109.133}"
SSH_KEY="${SSH_KEY:-/home/tyson/.ssh/oracle-2.key}"
REMOTE_DIR="${REMOTE_DIR:-/var/www/jw-letters}"

cd "$ROOT"
npm run build

ssh -i "$SSH_KEY" "$DEPLOY_HOST" "sudo mkdir -p '$REMOTE_DIR' && sudo chown opc:opc '$REMOTE_DIR'"
rsync -avz --delete -e "ssh -i $SSH_KEY" "$ROOT/client/dist/" "$DEPLOY_HOST:$REMOTE_DIR/"
ssh -i "$SSH_KEY" "$DEPLOY_HOST" "sudo restorecon -RF '$REMOTE_DIR'"

echo "Deployed client/dist/ to $DEPLOY_HOST:$REMOTE_DIR/"

