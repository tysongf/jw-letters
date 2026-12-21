#!/usr/bin/env bash
# Builds the static website (`client/dist`) and syncs it to a remote server over SSH/rsync.
# Configuration can be placed in a gitignored `.env.deploy` file at the repository root
# (see `deploy/deploy.env.example`) or passed as environment variables.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$REPO_ROOT/.env.deploy"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${DEPLOY_HOST:-}" || -z "${REMOTE_DIR:-}" ]]; then
  echo "Error: DEPLOY_HOST and REMOTE_DIR must be set." >&2
  echo "Copy deploy/deploy.env.example to .env.deploy and fill in your server details." >&2
  exit 1
fi

SSH_ARGS=()
if [[ -n "${SSH_KEY:-}" ]]; then
  SSH_ARGS=(-i "$SSH_KEY")
fi

RSYNC_SSH="ssh"
if [[ -n "${SSH_KEY:-}" ]]; then
  RSYNC_SSH="ssh -i $SSH_KEY"
fi

cd "$REPO_ROOT"
npm run build

# Ensure the target directory exists and is owned by the SSH user.
ssh "${SSH_ARGS[@]}" "$DEPLOY_HOST" "sudo mkdir -p '$REMOTE_DIR' && sudo chown \"\$(id -un):\$(id -gn)\" '$REMOTE_DIR'"

rsync -avz --delete -e "$RSYNC_SSH" "$REPO_ROOT/client/dist/" "$DEPLOY_HOST:$REMOTE_DIR/"

# Restore SELinux file contexts on RHEL / Oracle Linux hosts when available.
ssh "${SSH_ARGS[@]}" "$DEPLOY_HOST" "if command -v restorecon >/dev/null 2>&1; then sudo restorecon -RF '$REMOTE_DIR'; fi"

echo "Deployed client/dist/ to $DEPLOY_HOST:$REMOTE_DIR/"
